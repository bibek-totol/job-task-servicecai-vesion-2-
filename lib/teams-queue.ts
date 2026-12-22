// Server-only disk-backed async queue for Microsoft Teams webhook delivery.
// - Persists every job atomically to disk BEFORE returning 202 Accepted (zero lost leads on crash).
// - Never stores secret webhook URLs on disk — resolves them from env via `webhookKey` at send time.
// - Uses atomic rename claims so overlapping blue/green containers never send duplicates.
// - Moves permanently failed jobs to `failed/` instead of silently dropping them.

import fs from "node:fs/promises";
import path from "node:path";

export type TeamsWebhookKey = "HR" | "BUSINESS";

export interface TeamsFact {
  title: string;
  value: string;
}

export interface TeamsAction {
  title: string;
  url: string;
}

export interface TeamsJobPayload {
  id: string;
  title: string;
  subtitle?: string;
  facts: TeamsFact[];
  webhookKey: TeamsWebhookKey;
  note?: string;
  actions?: TeamsAction[];
}

interface PersistedJob {
  payload: TeamsJobPayload;
  attempts: number;
  enqueuedAt: number;
  nextAttemptAt: number;
  lastError?: string;
}

interface QueueRuntimeState {
  active: number;
  inFlightIds: Set<string>;
  draining: boolean;
  schedulerStarted: boolean;
}

const MAX_CONCURRENCY = 3;
const MAX_QUEUE_SIZE = 500;
const MAX_ATTEMPTS = 4; // 1 initial attempt + 3 retries
const REQUEST_TIMEOUT_MS = 10_000;
const BACKOFF_MS = [1_000, 3_000, 7_000];
const STALE_CLAIM_MS = 60_000; // Reclaim crashed workers' jobs older than 60s
const SWEEP_INTERVAL_MS = 60_000; // Periodic sweep for delayed retries / recovered jobs
const SAFE_JOB_ID_PATTERN = /^[A-Z0-9-]+$/i;

const globalForQueue = globalThis as typeof globalThis & {
  __servicechaiTeamsDiskQueue?: QueueRuntimeState;
};

function getQueueState(): QueueRuntimeState {
  if (!globalForQueue.__servicechaiTeamsDiskQueue) {
    globalForQueue.__servicechaiTeamsDiskQueue = {
      active: 0,
      inFlightIds: new Set<string>(),
      draining: false,
      schedulerStarted: false,
    };
  }
  return globalForQueue.__servicechaiTeamsDiskQueue;
}

export function getTeamsQueueDir(): string {
  const custom = process.env.TEAMS_QUEUE_DIR?.trim();
  if (custom) return path.resolve(custom);
  return path.join(process.cwd(), "data", "queue");
}

function getFailedDir(): string {
  return path.join(getTeamsQueueDir(), "failed");
}

function getPendingPath(id: string): string {
  return path.join(getTeamsQueueDir(), `${id}.json`);
}

function getProcessingPath(id: string): string {
  return path.join(getTeamsQueueDir(), `${id}.processing.${process.pid}.json`);
}

function resolveWebhookUrl(key: TeamsWebhookKey): string {
  if (key === "HR") return process.env.TEAMS_WEBHOOK_HR?.trim() || "";
  return process.env.TEAMS_WEBHOOK_Business?.trim() || "";
}

function sanitizeCardText(value: string, maxLength = 300): string {
  const cleaned = value.replace(/\r\n/g, "\n").trim();
  if (cleaned.length <= maxLength) return cleaned;
  return `${cleaned.slice(0, maxLength - 1)}…`;
}

export function buildAdaptiveCardMessage(payload: TeamsJobPayload) {
  const body: Record<string, unknown>[] = [
    {
      type: "TextBlock",
      text: sanitizeCardText(payload.title, 120),
      size: "Large",
      weight: "Bolder",
      color: "Accent",
      wrap: true,
    },
  ];

  if (payload.subtitle) {
    body.push({
      type: "TextBlock",
      text: sanitizeCardText(payload.subtitle, 200),
      size: "Small",
      isSubtle: true,
      spacing: "None",
      wrap: true,
    });
  }

  body.push({
    type: "FactSet",
    spacing: "Medium",
    facts: payload.facts
      .filter((f) => f.value.trim().length > 0)
      .map((f) => ({
        title: sanitizeCardText(f.title, 60),
        value: sanitizeCardText(f.value, 400),
      })),
  });

  if (payload.note) {
    body.push({
      type: "TextBlock",
      text: sanitizeCardText(payload.note, 300),
      size: "Small",
      isSubtle: true,
      spacing: "Medium",
      wrap: true,
    });
  }

  const card: Record<string, unknown> = {
    $schema: "http://adaptivecards.io/schemas/adaptive-card.json",
    type: "AdaptiveCard",
    version: "1.4",
    body,
  };

  if (payload.actions && payload.actions.length > 0) {
    card.actions = payload.actions.map((action) => ({
      type: "Action.OpenUrl",
      title: sanitizeCardText(action.title, 40),
      url: action.url,
    }));
  }

  return {
    type: "message",
    attachments: [
      {
        contentType: "application/vnd.microsoft.card.adaptive",
        contentUrl: null,
        content: card,
      },
    ],
  };
}

function getRetryDelayMs(attempt: number, retryAfterHeader: string | null): number {
  if (retryAfterHeader) {
    const seconds = Number(retryAfterHeader);
    if (Number.isFinite(seconds) && seconds > 0 && seconds <= 30) {
      return Math.ceil(seconds * 1_000);
    }
  }
  return BACKOFF_MS[Math.min(attempt - 1, BACKOFF_MS.length - 1)];
}

async function ensureDirs(): Promise<void> {
  await fs.mkdir(getTeamsQueueDir(), { recursive: true });
  await fs.mkdir(getFailedDir(), { recursive: true });
}

async function atomicWriteJson(targetPath: string, data: unknown): Promise<void> {
  const tmpPath = `${targetPath}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tmpPath, JSON.stringify(data, null, 2), "utf-8");
  await fs.rename(tmpPath, targetPath);
}

async function removeIfExists(filePath: string): Promise<void> {
  try {
    await fs.unlink(filePath);
  } catch (err: unknown) {
    if ((err as NodeJS.ErrnoException)?.code !== "ENOENT") {
      throw err;
    }
  }
}

async function moveToFailed(job: PersistedJob, claimPath: string, reason: string): Promise<void> {
  try {
    await ensureDirs();
    const deadLetterPath = path.join(getFailedDir(), `${job.payload.id}.json`);
    await atomicWriteJson(deadLetterPath, {
      ...job,
      lastError: reason,
      failedAt: new Date().toISOString(),
    });
    await removeIfExists(claimPath);
  } catch (err: unknown) {
    console.error(`[teams-queue] Failed to move ${job.payload.id} to dead-letter folder:`, err);
  }
}

async function scheduleRetryOnDisk(
  job: PersistedJob,
  claimPath: string,
  delayMs: number,
  reason: string
): Promise<void> {
  const updated: PersistedJob = {
    ...job,
    nextAttemptAt: Date.now() + delayMs,
    lastError: reason,
  };

  try {
    await atomicWriteJson(getPendingPath(job.payload.id), updated);
    await removeIfExists(claimPath);
  } catch (err: unknown) {
    console.error(`[teams-queue] Failed to persist retry for ${job.payload.id}:`, err);
    return;
  }

  const timer = setTimeout(() => {
    void drainQueue();
  }, delayMs);

  if (typeof timer.unref === "function") {
    timer.unref();
  }
}

async function deliverClaimedJob(job: PersistedJob, claimPath: string): Promise<void> {
  const { payload } = job;
  const webhookUrl = resolveWebhookUrl(payload.webhookKey);
  if (!webhookUrl) {
    const reason = `Missing env webhook URL for key "${payload.webhookKey}".`;
    console.error(`[teams-queue] ${payload.id}: ${reason}`);
    await moveToFailed(job, claimPath, reason);
    return;
  }

  job.attempts += 1;

  try {
    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(buildAdaptiveCardMessage(payload)),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    if (res.ok) {
      await removeIfExists(claimPath);
      console.info(
        `[teams-queue] Delivered ${payload.id} -> ${payload.webhookKey} (attempt ${job.attempts}).`
      );
      return;
    }

    const retryable = res.status === 429 || res.status >= 500;
    const reason = `HTTP ${res.status}`;
    if (retryable && job.attempts < MAX_ATTEMPTS) {
      const delay = getRetryDelayMs(job.attempts, res.headers.get("retry-after"));
      console.warn(
        `[teams-queue] ${payload.id} got ${reason}; retrying in ${delay}ms (attempt ${job.attempts}/${MAX_ATTEMPTS}).`
      );
      await scheduleRetryOnDisk(job, claimPath, delay, reason);
      return;
    }

    console.error(
      `[teams-queue] Permanently failed ${payload.id}: ${reason} after ${job.attempts} attempt(s).`
    );
    await moveToFailed(job, claimPath, reason);
  } catch (err: unknown) {
    const reason = err instanceof Error ? err.message : "Unknown network error";
    if (job.attempts < MAX_ATTEMPTS) {
      const delay = getRetryDelayMs(job.attempts, null);
      console.warn(
        `[teams-queue] ${payload.id} error (${reason}); retrying in ${delay}ms (attempt ${job.attempts}/${MAX_ATTEMPTS}).`
      );
      await scheduleRetryOnDisk(job, claimPath, delay, reason);
      return;
    }

    console.error(
      `[teams-queue] Permanently failed ${payload.id} after ${job.attempts} attempt(s): ${reason}`
    );
    await moveToFailed(job, claimPath, reason);
  }
}

async function reclaimStaleProcessingFiles(): Promise<number> {
  const dir = getTeamsQueueDir();
  let entries: string[];
  try {
    entries = await fs.readdir(dir);
  } catch (err: unknown) {
    if ((err as NodeJS.ErrnoException)?.code === "ENOENT") return 0;
    throw err;
  }

  const now = Date.now();
  let reclaimed = 0;

  for (const entry of entries) {
    const match = entry.match(/^([A-Z0-9-]+)\.processing\.\d+\.json$/i);
    if (!match) continue;

    const id = match[1];
    const processingPath = path.join(dir, entry);
    const stat = await fs.stat(processingPath).catch(() => null);
    if (!stat || now - stat.mtimeMs < STALE_CLAIM_MS) continue;

    try {
      await fs.rename(processingPath, getPendingPath(id));
      reclaimed += 1;
    } catch (err: unknown) {
      if ((err as NodeJS.ErrnoException)?.code !== "ENOENT") {
        console.error(`[teams-queue] Failed to reclaim ${entry}:`, err);
      }
    }
  }

  return reclaimed;
}

async function countPendingFiles(): Promise<number> {
  try {
    const entries = await fs.readdir(getTeamsQueueDir());
    return entries.filter((name) => /^[A-Z0-9-]+\.json$/i.test(name)).length;
  } catch {
    return 0;
  }
}

async function claimAndStartNextJobs(): Promise<void> {
  const state = getQueueState();
  if (state.active >= MAX_CONCURRENCY) return;

  const dir = getTeamsQueueDir();
  let entries: string[];
  try {
    entries = await fs.readdir(dir);
  } catch (err: unknown) {
    if ((err as NodeJS.ErrnoException)?.code === "ENOENT") return;
    console.error("[teams-queue] Failed to read queue directory:", err);
    return;
  }

  const pendingFiles = entries
    .filter((name) => /^[A-Z0-9-]+\.json$/i.test(name))
    .sort();

  const now = Date.now();

  for (const fileName of pendingFiles) {
    if (state.active >= MAX_CONCURRENCY) break;

    const id = fileName.slice(0, -5);
    if (!SAFE_JOB_ID_PATTERN.test(id) || state.inFlightIds.has(id)) continue;

    const pendingPath = path.join(dir, fileName);
    let parsed: PersistedJob;
    try {
      const raw = await fs.readFile(pendingPath, "utf-8");
      parsed = JSON.parse(raw) as PersistedJob;
    } catch (err: unknown) {
      if ((err as NodeJS.ErrnoException)?.code === "ENOENT") continue;
      console.error(`[teams-queue] Corrupt queue file ${fileName}; moving to failed/.`, err);
      await fs.mkdir(getFailedDir(), { recursive: true }).catch(() => {});
      await fs.rename(pendingPath, path.join(getFailedDir(), fileName)).catch(() => {});
      continue;
    }

    if (typeof parsed.nextAttemptAt === "number" && parsed.nextAttemptAt > now) {
      continue;
    }

    // Atomic rename claim guarantees only one container processes this job
    const claimPath = getProcessingPath(id);
    try {
      await fs.rename(pendingPath, claimPath);
    } catch (err: unknown) {
      if ((err as NodeJS.ErrnoException)?.code === "ENOENT") continue;
      console.error(`[teams-queue] Failed to claim ${fileName}:`, err);
      continue;
    }

    state.active += 1;
    state.inFlightIds.add(id);

    void deliverClaimedJob(parsed, claimPath).finally(() => {
      state.active -= 1;
      state.inFlightIds.delete(id);
      void drainQueue();
    });
  }
}

export async function drainQueue(): Promise<void> {
  const state = getQueueState();
  if (state.draining) return;

  state.draining = true;
  try {
    await claimAndStartNextJobs();
  } finally {
    state.draining = false;
  }
}

export async function recoverPendingTeamsJobs(): Promise<void> {
  try {
    await ensureDirs();
    const reclaimed = await reclaimStaleProcessingFiles();
    const pending = await countPendingFiles();
    if (reclaimed > 0 || pending > 0) {
      console.info(
        `[teams-queue] Recovery scan found ${pending} pending job(s) (${reclaimed} stale claim(s) reclaimed).`
      );
    }
    await drainQueue();
  } catch (err: unknown) {
    console.error("[teams-queue] Startup recovery error:", err);
  }
}

export function ensureTeamsQueueScheduler(): void {
  const state = getQueueState();
  if (state.schedulerStarted) return;
  state.schedulerStarted = true;

  const timer = setInterval(() => {
    void recoverPendingTeamsJobs();
  }, SWEEP_INTERVAL_MS);

  if (typeof timer.unref === "function") {
    timer.unref();
  }
}

export async function enqueueTeamsNotification(
  payload: TeamsJobPayload
): Promise<{ accepted: boolean; queueDepth: number }> {
  if (!SAFE_JOB_ID_PATTERN.test(payload.id)) {
    throw new Error("Invalid queue job ID.");
  }

  ensureTeamsQueueScheduler();
  await ensureDirs();

  const currentDepth = await countPendingFiles();
  if (currentDepth >= MAX_QUEUE_SIZE) {
    return { accepted: false, queueDepth: currentDepth };
  }

  const job: PersistedJob = {
    payload,
    attempts: 0,
    enqueuedAt: Date.now(),
    nextAttemptAt: Date.now(),
  };

  // Persist atomically to disk BEFORE returning 202 Accepted
  await atomicWriteJson(getPendingPath(payload.id), job);

  queueMicrotask(() => {
    void drainQueue();
  });

  return {
    accepted: true,
    queueDepth: currentDepth + 1,
  };
}

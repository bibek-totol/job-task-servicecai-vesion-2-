import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

export const CV_TTL_DAYS = 30;
export const CV_TTL_MS = CV_TTL_DAYS * 24 * 60 * 60 * 1000;
export const MAX_CV_SIZE_BYTES = Math.round(2.5 * 1024 * 1024); // 2.5 MB (2,621,440 bytes)

const APPLICATION_ID_PATTERN = /^SC-\d{8}-[A-F0-9]{6}$/;
const CLEANUP_INTERVAL_MS = 6 * 60 * 60 * 1000; // Every 6 hours
const OPPORTUNISTIC_CLEANUP_GAP_MS = 10 * 60 * 1000; // At most once per 10 min on upload

interface CvMetadata {
  applicationId: string;
  originalName: string;
  size: number;
  createdAt: number;
  expiresAt: number;
}

interface StorageRuntimeState {
  timerStarted: boolean;
  lastCleanupAt: number;
  cleaning: boolean;
}

const globalForCvStorage = globalThis as typeof globalThis & {
  __servicechaiCvStorageState?: StorageRuntimeState;
};

function getRuntimeState(): StorageRuntimeState {
  if (!globalForCvStorage.__servicechaiCvStorageState) {
    globalForCvStorage.__servicechaiCvStorageState = {
      timerStarted: false,
      lastCleanupAt: 0,
      cleaning: false,
    };
  }
  return globalForCvStorage.__servicechaiCvStorageState;
}

export function getCvStorageDir(): string {
  const custom = process.env.CV_STORAGE_DIR?.trim();
  if (custom) return path.resolve(custom);
  return path.join(process.cwd(), "data", "cvs");
}

export function isValidApplicationId(id: string): boolean {
  return APPLICATION_ID_PATTERN.test(id);
}

export function sanitizeDownloadFilename(name: string, fallbackId: string): string {
  const base = path.basename(name).replace(/[\r\n"<>:\\/|?*\x00-\x1f]/g, "_").trim();
  if (!base) return `${fallbackId}.pdf`;
  return base.toLowerCase().endsWith(".pdf") ? base : `${base}.pdf`;
}

function getFilePaths(id: string): { pdfPath: string; metaPath: string } {
  const dir = getCvStorageDir();
  return {
    pdfPath: path.join(dir, `${id}.pdf`),
    metaPath: path.join(dir, `${id}.json`),
  };
}

async function ensureStorageDir(): Promise<void> {
  await fs.mkdir(getCvStorageDir(), { recursive: true });
}

async function removeIfExists(filePath: string): Promise<boolean> {
  try {
    await fs.unlink(filePath);
    return true;
  } catch (err: unknown) {
    if ((err as NodeJS.ErrnoException)?.code === "ENOENT") return false;
    throw err;
  }
}

async function readMetadata(metaPath: string): Promise<CvMetadata | null> {
  try {
    const raw = await fs.readFile(metaPath, "utf-8");
    const parsed = JSON.parse(raw) as Partial<CvMetadata>;
    if (typeof parsed.expiresAt === "number" && typeof parsed.originalName === "string") {
      return parsed as CvMetadata;
    }
    return null;
  } catch {
    return null;
  }
}

export async function cleanupExpiredCvs(): Promise<number> {
  const state = getRuntimeState();
  if (state.cleaning) return 0;

  state.cleaning = true;
  state.lastCleanupAt = Date.now();
  let deletedCount = 0;

  try {
    const dir = getCvStorageDir();
    let entries: string[];
    try {
      entries = await fs.readdir(dir);
    } catch (err: unknown) {
      if ((err as NodeJS.ErrnoException)?.code === "ENOENT") return 0;
      throw err;
    }

    const now = Date.now();
    const seenIds = new Set<string>();

    for (const entry of entries) {
      const ext = path.extname(entry);
      if (ext !== ".pdf" && ext !== ".json") continue;
      const id = path.basename(entry, ext);
      if (!isValidApplicationId(id) || seenIds.has(id)) continue;
      seenIds.add(id);

      const { pdfPath, metaPath } = getFilePaths(id);
      const meta = await readMetadata(metaPath);

      let expired = false;
      if (meta) {
        expired = now >= meta.expiresAt;
      } else {
        // Fallback to file modification time if metadata sidecar is missing
        const stat = await fs.stat(pdfPath).catch(() => null);
        if (stat) {
          expired = now - stat.mtimeMs >= CV_TTL_MS;
        } else {
          // Orphaned .json sidecar with no .pdf
          expired = true;
        }
      }

      if (expired) {
        const pdfDeleted = await removeIfExists(pdfPath);
        await removeIfExists(metaPath);
        if (pdfDeleted) deletedCount += 1;
      }
    }

    if (deletedCount > 0) {
      console.info(`[cv-storage] Auto-deleted ${deletedCount} expired CV file(s) (> ${CV_TTL_DAYS} days).`);
    }
  } catch (err: unknown) {
    console.error("[cv-storage] Cleanup error:", err);
  } finally {
    state.cleaning = false;
  }

  return deletedCount;
}

export function ensureCvCleanupScheduler(): void {
  const state = getRuntimeState();
  if (state.timerStarted) return;
  state.timerStarted = true;

  const timer = setInterval(() => {
    void cleanupExpiredCvs();
  }, CLEANUP_INTERVAL_MS);

  if (typeof timer.unref === "function") {
    timer.unref();
  }
}

export async function saveCvFile(
  applicationId: string,
  originalName: string,
  buffer: Buffer
): Promise<{ expiresAt: number }> {
  if (!isValidApplicationId(applicationId)) {
    throw new Error("Invalid application ID.");
  }

  ensureCvCleanupScheduler();

  // Opportunistic background cleanup (throttled so concurrent uploads stay fast)
  const state = getRuntimeState();
  if (Date.now() - state.lastCleanupAt >= OPPORTUNISTIC_CLEANUP_GAP_MS) {
    void cleanupExpiredCvs();
  }

  await ensureStorageDir();

  const now = Date.now();
  const expiresAt = now + CV_TTL_MS;
  const safeName = sanitizeDownloadFilename(originalName, applicationId);
  const { pdfPath, metaPath } = getFilePaths(applicationId);

  const meta: CvMetadata = {
    applicationId,
    originalName: safeName,
    size: buffer.length,
    createdAt: now,
    expiresAt,
  };

  await fs.writeFile(pdfPath, buffer);
  await fs.writeFile(metaPath, JSON.stringify(meta, null, 2), "utf-8");

  return { expiresAt };
}

export type ReadCvResult =
  | { status: "ok"; buffer: Buffer; originalName: string; expiresAt: number }
  | { status: "expired" }
  | { status: "missing" };

export async function readCvFile(applicationId: string): Promise<ReadCvResult> {
  if (!isValidApplicationId(applicationId)) {
    return { status: "missing" };
  }

  const { pdfPath, metaPath } = getFilePaths(applicationId);
  const meta = await readMetadata(metaPath);

  let stat;
  try {
    stat = await fs.stat(pdfPath);
  } catch (err: unknown) {
    if ((err as NodeJS.ErrnoException)?.code === "ENOENT") {
      await removeIfExists(metaPath);
      return { status: "missing" };
    }
    throw err;
  }

  const expiresAt = meta?.expiresAt ?? stat.mtimeMs + CV_TTL_MS;
  if (Date.now() >= expiresAt) {
    await removeIfExists(pdfPath);
    await removeIfExists(metaPath);
    return { status: "expired" };
  }

  const buffer = await fs.readFile(pdfPath);
  return {
    status: "ok",
    buffer,
    originalName: meta?.originalName ?? `${applicationId}.pdf`,
    expiresAt,
  };
}

function getSigningSecret(): string {
  return process.env.SITE_PASSWORD_SECRET?.trim() || "";
}

function computeSignature(applicationId: string, expMs: number, secret: string): string {
  return crypto
    .createHmac("sha256", secret)
    .update(`${applicationId}.${expMs}`)
    .digest("base64url");
}

export function buildSignedCvUrl(
  baseUrl: string,
  applicationId: string,
  expiresAtMs: number
): string | null {
  const secret = getSigningSecret();
  if (!secret) return null;

  const token = computeSignature(applicationId, expiresAtMs, secret);
  const cleanBase = baseUrl.replace(/\/+$/, "");
  return `${cleanBase}/api/careers/cv/${encodeURIComponent(applicationId)}?exp=${expiresAtMs}&token=${encodeURIComponent(token)}`;
}

export function verifyCvToken(
  applicationId: string,
  expParam: string | null,
  tokenParam: string | null
): boolean {
  if (!expParam || !tokenParam || !isValidApplicationId(applicationId)) return false;

  const secret = getSigningSecret();
  if (!secret) return false;

  const expMs = Number(expParam);
  if (!Number.isFinite(expMs) || Date.now() >= expMs) return false;

  const expected = computeSignature(applicationId, expMs, secret);
  const actualBuf = Buffer.from(tokenParam);
  const expectedBuf = Buffer.from(expected);

  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

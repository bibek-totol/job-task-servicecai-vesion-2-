import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

export const RFP_TTL_DAYS = 30;
export const RFP_TTL_MS = RFP_TTL_DAYS * 24 * 60 * 60 * 1000;
export const MAX_RFP_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB (5,242,880 bytes)

const RFP_ID_PATTERN = /^RFP-\d{8}-[A-F0-9]{6}$/;
const CLEANUP_INTERVAL_MS = 6 * 60 * 60 * 1000; // Every 6 hours
const OPPORTUNISTIC_CLEANUP_GAP_MS = 10 * 60 * 1000; // At most once per 10 min on upload

interface RfpMetadata {
  referenceId: string;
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

const globalForRfpStorage = globalThis as typeof globalThis & {
  __servicechaiRfpStorageState?: StorageRuntimeState;
};

function getRuntimeState(): StorageRuntimeState {
  if (!globalForRfpStorage.__servicechaiRfpStorageState) {
    globalForRfpStorage.__servicechaiRfpStorageState = {
      timerStarted: false,
      lastCleanupAt: 0,
      cleaning: false,
    };
  }
  return globalForRfpStorage.__servicechaiRfpStorageState;
}

export function getRfpStorageDir(): string {
  const custom = process.env.RFP_STORAGE_DIR?.trim();
  if (custom) return path.resolve(custom);
  return path.join(process.cwd(), "data", "rfps");
}

export function isValidRfpId(id: string): boolean {
  return RFP_ID_PATTERN.test(id);
}

export function sanitizeRfpFilename(name: string, fallbackId: string): string {
  const base = path.basename(name).replace(/[\r\n"<>:\\/|?*\x00-\x1f]/g, "_").trim();
  if (!base) return `${fallbackId}.pdf`;
  return base.toLowerCase().endsWith(".pdf") ? base : `${base}.pdf`;
}

function getFilePaths(id: string): { pdfPath: string; metaPath: string } {
  const dir = getRfpStorageDir();
  return {
    pdfPath: path.join(dir, `${id}.pdf`),
    metaPath: path.join(dir, `${id}.json`),
  };
}

async function ensureStorageDir(): Promise<void> {
  await fs.mkdir(getRfpStorageDir(), { recursive: true });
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

async function readMetadata(metaPath: string): Promise<RfpMetadata | null> {
  try {
    const raw = await fs.readFile(metaPath, "utf-8");
    const parsed = JSON.parse(raw) as Partial<RfpMetadata>;
    if (typeof parsed.expiresAt === "number" && typeof parsed.originalName === "string") {
      return parsed as RfpMetadata;
    }
    return null;
  } catch {
    return null;
  }
}

export async function cleanupExpiredRfps(): Promise<number> {
  const state = getRuntimeState();
  if (state.cleaning) return 0;

  state.cleaning = true;
  state.lastCleanupAt = Date.now();
  let deletedCount = 0;

  try {
    const dir = getRfpStorageDir();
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
      if (!isValidRfpId(id) || seenIds.has(id)) continue;
      seenIds.add(id);

      const { pdfPath, metaPath } = getFilePaths(id);
      const meta = await readMetadata(metaPath);

      let expired = false;
      if (meta) {
        expired = now >= meta.expiresAt;
      } else {
        const stat = await fs.stat(pdfPath).catch(() => null);
        if (stat) {
          expired = now - stat.mtimeMs >= RFP_TTL_MS;
        } else {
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
      console.info(
        `[rfp-storage] Auto-deleted ${deletedCount} expired RFP file(s) (> ${RFP_TTL_DAYS} days).`
      );
    }
  } catch (err: unknown) {
    console.error("[rfp-storage] Cleanup error:", err);
  } finally {
    state.cleaning = false;
  }

  return deletedCount;
}

export function ensureRfpCleanupScheduler(): void {
  const state = getRuntimeState();
  if (state.timerStarted) return;
  state.timerStarted = true;

  const timer = setInterval(() => {
    void cleanupExpiredRfps();
  }, CLEANUP_INTERVAL_MS);

  if (typeof timer.unref === "function") {
    timer.unref();
  }
}

export async function saveRfpFile(
  referenceId: string,
  originalName: string,
  buffer: Buffer
): Promise<{ expiresAt: number }> {
  if (!isValidRfpId(referenceId)) {
    throw new Error("Invalid RFP reference ID.");
  }

  ensureRfpCleanupScheduler();

  const state = getRuntimeState();
  if (Date.now() - state.lastCleanupAt >= OPPORTUNISTIC_CLEANUP_GAP_MS) {
    void cleanupExpiredRfps();
  }

  await ensureStorageDir();

  const now = Date.now();
  const expiresAt = now + RFP_TTL_MS;
  const safeName = sanitizeRfpFilename(originalName, referenceId);
  const { pdfPath, metaPath } = getFilePaths(referenceId);

  const meta: RfpMetadata = {
    referenceId,
    originalName: safeName,
    size: buffer.length,
    createdAt: now,
    expiresAt,
  };

  await fs.writeFile(pdfPath, buffer);
  await fs.writeFile(metaPath, JSON.stringify(meta, null, 2), "utf-8");

  return { expiresAt };
}

export type ReadRfpResult =
  | { status: "ok"; buffer: Buffer; originalName: string; expiresAt: number }
  | { status: "expired" }
  | { status: "missing" };

export async function readRfpFile(referenceId: string): Promise<ReadRfpResult> {
  if (!isValidRfpId(referenceId)) {
    return { status: "missing" };
  }

  const { pdfPath, metaPath } = getFilePaths(referenceId);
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

  const expiresAt = meta?.expiresAt ?? stat.mtimeMs + RFP_TTL_MS;
  if (Date.now() >= expiresAt) {
    await removeIfExists(pdfPath);
    await removeIfExists(metaPath);
    return { status: "expired" };
  }

  const buffer = await fs.readFile(pdfPath);
  return {
    status: "ok",
    buffer,
    originalName: meta?.originalName ?? `${referenceId}.pdf`,
    expiresAt,
  };
}

function getSigningSecret(): string {
  return process.env.SITE_PASSWORD_SECRET?.trim() || "";
}

function computeSignature(referenceId: string, expMs: number, secret: string): string {
  // Include "rfp." domain separator so CV tokens can never be replayed on RFP URLs
  return crypto
    .createHmac("sha256", secret)
    .update(`rfp.${referenceId}.${expMs}`)
    .digest("base64url");
}

export function buildSignedRfpUrl(
  baseUrl: string,
  referenceId: string,
  expiresAtMs: number
): string | null {
  const secret = getSigningSecret();
  if (!secret) return null;

  const token = computeSignature(referenceId, expiresAtMs, secret);
  const cleanBase = baseUrl.replace(/\/+$/, "");
  return `${cleanBase}/api/business/rfp/${encodeURIComponent(referenceId)}?exp=${expiresAtMs}&token=${encodeURIComponent(token)}`;
}

export function verifyRfpToken(
  referenceId: string,
  expParam: string | null,
  tokenParam: string | null
): boolean {
  if (!expParam || !tokenParam || !isValidRfpId(referenceId)) return false;

  const secret = getSigningSecret();
  if (!secret) return false;

  const expMs = Number(expParam);
  if (!Number.isFinite(expMs) || Date.now() >= expMs) return false;

  const expected = computeSignature(referenceId, expMs, secret);
  const actualBuf = Buffer.from(tokenParam);
  const expectedBuf = Buffer.from(expected);

  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

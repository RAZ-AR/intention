import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import sharp from "sharp";

const STORAGE_ROOT = path.resolve(process.cwd(), process.env.STORAGE_DIR || "./storage");

async function ensureDir(dir: string) {
  await fs.mkdir(dir, { recursive: true });
}

export function resolveStoragePath(key: string): string {
  const safeKey = key.replace(/\.\./g, "").replace(/^\/+/, "");
  return path.join(STORAGE_ROOT, safeKey);
}

/**
 * Strips all EXIF/GPS metadata, normalizes to WebP, and creates both
 * a private original and a heavily blurred public preview.
 */
export async function saveProfilePhoto(buffer: Buffer): Promise<{
  originalKey: string;
  blurredKey: string;
}> {
  const id = crypto.randomBytes(12).toString("hex");
  const originalKey = `photos/orig_${id}.webp`;
  const blurredKey = `photos/blur_${id}.webp`;

  await ensureDir(path.join(STORAGE_ROOT, "photos"));

  // Re-encode with sharp (automatically strips EXIF/GPS by default unless withMetadata() is called)
  const originalBuf = await sharp(buffer)
    .rotate()
    .resize({ width: 900, height: 1200, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer();

  const blurredBuf = await sharp(originalBuf)
    .resize({ width: 220, height: 220, fit: "cover" })
    .blur(22)
    .webp({ quality: 60 })
    .toBuffer();

  await fs.writeFile(resolveStoragePath(originalKey), originalBuf);
  await fs.writeFile(resolveStoragePath(blurredKey), blurredBuf);

  return { originalKey, blurredKey };
}

/**
 * Temporarily stores a verification selfie for processing, then purges it immediately.
 */
export async function saveTempVerificationSelfie(buffer: Buffer): Promise<string> {
  const id = crypto.randomBytes(12).toString("hex");
  const tempKey = `verification/tmp_${id}.webp`;
  await ensureDir(path.join(STORAGE_ROOT, "verification"));

  const cleanBuf = await sharp(buffer)
    .rotate()
    .resize({ width: 640, height: 640, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 75 })
    .toBuffer();

  await fs.writeFile(resolveStoragePath(tempKey), cleanBuf);
  return tempKey;
}

export async function purgeMediaKey(key: string | null | undefined): Promise<void> {
  if (!key) return;
  try {
    await fs.unlink(resolveStoragePath(key));
  } catch {
    // Already removed or missing
  }
}

export async function readMediaKey(key: string): Promise<Buffer | null> {
  try {
    return await fs.readFile(resolveStoragePath(key));
  } catch {
    return null;
  }
}

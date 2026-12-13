import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { cleanText, MAX_PHOTO_SIZE_BYTES } from '../../src/shared/validators';

export type SafeImageMime = 'image/jpeg' | 'image/png' | 'image/webp';

export const UPLOAD_ROOT = path.resolve(process.cwd(), 'data', 'uploads');

const MIME_TO_EXT: Record<SafeImageMime, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

export function detectImageMimeFromBuffer(buffer: Buffer): SafeImageMime | null {
  if (!buffer || buffer.length < 12) {
    if (buffer && buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
      return 'image/jpeg';
    }
    if (
      buffer &&
      buffer.length >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    ) {
      return 'image/png';
    }
    return null;
  }

  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

export function validatePhotoBuffer(input: {
  buffer: Buffer;
  originalName: string;
  declaredMimeType?: string;
}): { valid: true; mimeType: SafeImageMime; sizeBytes: number; safeName: string } | { valid: false; error: string } {
  const safeName = cleanText(path.basename(input.originalName || 'photo'), 120) || 'photo';
  const sizeBytes = input.buffer.length;

  if (sizeBytes === 0) {
    return { valid: false, error: `Uploaded file "${safeName}" is empty.` };
  }
  if (sizeBytes > MAX_PHOTO_SIZE_BYTES) {
    return { valid: false, error: `Uploaded file "${safeName}" exceeds the 5 MB size limit.` };
  }

  const detectedMime = detectImageMimeFromBuffer(input.buffer);
  if (!detectedMime) {
    return { valid: false, error: `Uploaded file "${safeName}" must be a valid JPG, PNG, or WebP image.` };
  }

  if (
    input.declaredMimeType &&
    !['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(input.declaredMimeType.toLowerCase())
  ) {
    return { valid: false, error: `Unsupported image content type for "${safeName}".` };
  }

  return {
    valid: true,
    mimeType: detectedMime,
    sizeBytes,
    safeName,
  };
}

export function resolveConfinedStoragePath(storageKey: string, rootDir = UPLOAD_ROOT): string {
  const cleanKey = path.basename(storageKey);
  if (!cleanKey || cleanKey !== storageKey || !/^[a-zA-Z0-9_-]+\.(jpg|png|webp)$/.test(cleanKey)) {
    throw new Error('Invalid photo storage key.');
  }
  const normalizedRoot = path.resolve(rootDir);
  const resolved = path.resolve(normalizedRoot, cleanKey);
  if (!resolved.startsWith(normalizedRoot + path.sep)) {
    throw new Error('Path traversal attempt rejected.');
  }
  return resolved;
}

export interface StoredPhotoPayload {
  id: string;
  originalName: string;
  mimeType: SafeImageMime;
  sizeBytes: number;
  storageKey: string;
  buffer: Buffer;
  createdAt: string;
}

export function saveValidatedPhotoToDisk(
  file: { buffer: Buffer; originalName: string; mimeType?: string },
  rootDir = UPLOAD_ROOT,
): StoredPhotoPayload {
  const checked = validatePhotoBuffer({
    buffer: file.buffer,
    originalName: file.originalName,
    declaredMimeType: file.mimeType,
  });
  if (!checked.valid) {
    throw new Error(checked.error);
  }

  const id = `pho-${crypto.randomUUID()}`;
  const storageKey = `${id}${MIME_TO_EXT[checked.mimeType]}`;
  const targetPath = resolveConfinedStoragePath(storageKey, rootDir);
  fs.mkdirSync(path.resolve(rootDir), { recursive: true });
  fs.writeFileSync(targetPath, file.buffer);

  return {
    id,
    originalName: checked.safeName,
    mimeType: checked.mimeType,
    sizeBytes: checked.sizeBytes,
    storageKey,
    buffer: file.buffer,
    createdAt: new Date().toISOString(),
  };
}

export function readPhotoFromDisk(storageKey: string, rootDir = UPLOAD_ROOT): Buffer | null {
  try {
    const filePath = resolveConfinedStoragePath(storageKey, rootDir);
    if (!fs.existsSync(filePath)) return null;
    return fs.readFileSync(filePath);
  } catch {
    return null;
  }
}

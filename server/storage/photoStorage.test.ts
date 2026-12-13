import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  detectImageMimeFromBuffer,
  readPhotoFromDisk,
  resolveConfinedStoragePath,
  saveValidatedPhotoToDisk,
  validatePhotoBuffer,
} from './photoStorage';

const SAMPLE_PNG = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);

const SAMPLE_JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);

test('detectImageMimeFromBuffer validates magic bytes for PNG and JPEG and rejects spoofed HTML', () => {
  assert.equal(detectImageMimeFromBuffer(SAMPLE_PNG), 'image/png');
  assert.equal(detectImageMimeFromBuffer(SAMPLE_JPEG), 'image/jpeg');
  assert.equal(detectImageMimeFromBuffer(Buffer.from('<html><script>alert(1)</script></html>')), null);
});

test('validatePhotoBuffer rejects spoofed MIME types and oversize images', () => {
  const htmlSpoof = validatePhotoBuffer({
    buffer: Buffer.from('<svg onload=alert(1)></svg>'),
    originalName: 'evil.png',
    declaredMimeType: 'image/png',
  });
  assert.equal(htmlSpoof.valid, false);

  const oversized = Buffer.concat([SAMPLE_PNG, Buffer.alloc(5 * 1024 * 1024 + 10)]);
  const sizeCheck = validatePhotoBuffer({
    buffer: oversized,
    originalName: 'huge.png',
    declaredMimeType: 'image/png',
  });
  assert.equal(sizeCheck.valid, false);
});

test('resolveConfinedStoragePath blocks path traversal keys', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'artisan-photo-'));
  try {
    assert.throws(() => resolveConfinedStoragePath('../secret.png', tmpDir));
    assert.throws(() => resolveConfinedStoragePath('sub/file.png', tmpDir));
    assert.throws(() => resolveConfinedStoragePath('pho-123.svg', tmpDir));
    const safePath = resolveConfinedStoragePath('pho-123.png', tmpDir);
    assert.ok(safePath.startsWith(path.resolve(tmpDir) + path.sep));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('saveValidatedPhotoToDisk writes valid images and reads them safely', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'artisan-photo-save-'));
  try {
    const saved = saveValidatedPhotoToDisk(
      { buffer: SAMPLE_PNG, originalName: '../../leak-under-sink.png', mimeType: 'image/png' },
      tmpDir,
    );
    assert.equal(saved.mimeType, 'image/png');
    assert.equal(saved.originalName, 'leak-under-sink.png');
    assert.ok(saved.storageKey.endsWith('.png'));
    const loaded = readPhotoFromDisk(saved.storageKey, tmpDir);
    assert.ok(loaded);
    assert.equal(Buffer.compare(loaded, SAMPLE_PNG), 0);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

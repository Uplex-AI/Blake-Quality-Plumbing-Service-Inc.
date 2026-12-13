import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadAppEnv, resolveDatabaseConnectionConfig, summarizeEnvReadiness } from './env';

test('resolveDatabaseConnectionConfig prefers pooled DATABASE_URL for queries and unpooled for migrations', () => {
  const config = resolveDatabaseConnectionConfig({
    DATABASE_URL: 'postgres://user:pass@ep-cool-pooler.us-east-2.aws.neon.tech/neondb?sslmode=require',
    DATABASE_URL_UNPOOLED: 'postgres://user:pass@ep-cool.us-east-2.aws.neon.tech/neondb?sslmode=require',
  });

  assert.equal(config.mode, 'neon');
  assert.ok(config.runtimeUrl?.includes('-pooler'));
  assert.ok(!config.migrationUrl?.includes('-pooler'));
});

test('resolveDatabaseConnectionConfig falls back cleanly when no database URL is set', () => {
  const config = resolveDatabaseConnectionConfig({});
  assert.equal(config.mode, 'local_preview_fallback');
  assert.equal(config.runtimeUrl, null);
  assert.equal(config.migrationUrl, null);
});

test('loadAppEnv reads .env.local without overwriting existing process.env secrets', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'artisan-env-'));
  fs.writeFileSync(path.join(tmpDir, '.env.local'), 'TEST_ARTISAN_LOCAL=from-local\nTEST_ARTISAN_SHARED=local\n');
  fs.writeFileSync(path.join(tmpDir, '.env'), 'TEST_ARTISAN_BASE=from-env\nTEST_ARTISAN_SHARED=base\n');

  delete process.env.TEST_ARTISAN_LOCAL;
  delete process.env.TEST_ARTISAN_BASE;
  delete process.env.TEST_ARTISAN_SHARED;

  try {
    loadAppEnv(tmpDir);
    assert.equal(process.env.TEST_ARTISAN_LOCAL, 'from-local');
    assert.equal(process.env.TEST_ARTISAN_BASE, 'from-env');
    assert.equal(process.env.TEST_ARTISAN_SHARED, 'local');
  } finally {
    delete process.env.TEST_ARTISAN_LOCAL;
    delete process.env.TEST_ARTISAN_BASE;
    delete process.env.TEST_ARTISAN_SHARED;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('summarizeEnvReadiness accurately detects configured keys', () => {
  const ready = summarizeEnvReadiness({
    DATABASE_URL: 'postgres://pooled',
    DATABASE_URL_UNPOOLED: 'postgres://direct',
    RESEND_API_KEY: 're_123',
    RESEND_FROM_EMAIL: 'no-reply@example.com',
    VITE_GA4_MEASUREMENT_ID: 'G-TEST123',
  });

  assert.equal(ready.databaseConfigured, true);
  assert.equal(ready.unpooledMigrationConfigured, true);
  assert.equal(ready.resendConfigured, true);
  assert.equal(ready.ga4MeasurementConfigured, true);
  assert.equal(ready.ga4DataApiConfigured, false);
});

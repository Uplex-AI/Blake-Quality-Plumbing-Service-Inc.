import fs from 'node:fs';
import path from 'node:path';

export interface DatabaseConnectionConfig {
  runtimeUrl: string | null;
  migrationUrl: string | null;
  mode: 'neon' | 'local_preview_fallback';
}

function applyEnvFile(filePath: string): void {
  if (!fs.existsSync(filePath)) return;
  const text = fs.readFileSync(filePath, 'utf8');
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    const value = trimmed.slice(eq + 1).trim().replace(/^['"]|['"]$/g, '');
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

export function loadAppEnv(cwd = process.cwd()): void {
  applyEnvFile(path.resolve(cwd, '.env.local'));
  applyEnvFile(path.resolve(cwd, '.env'));
}

export function resolveDatabaseConnectionConfig(env: NodeJS.ProcessEnv = process.env): DatabaseConnectionConfig {
  const pooled = env.DATABASE_URL?.trim() || null;
  const unpooled = env.DATABASE_URL_UNPOOLED?.trim() || null;
  const runtimeUrl = pooled || unpooled;
  const migrationUrl = unpooled || pooled;

  return {
    runtimeUrl,
    migrationUrl,
    mode: runtimeUrl ? 'neon' : 'local_preview_fallback',
  };
}

export function summarizeEnvReadiness(env: NodeJS.ProcessEnv = process.env) {
  return {
    databaseConfigured: Boolean(env.DATABASE_URL?.trim() || env.DATABASE_URL_UNPOOLED?.trim()),
    unpooledMigrationConfigured: Boolean(env.DATABASE_URL_UNPOOLED?.trim()),
    resendConfigured: Boolean(env.RESEND_API_KEY?.trim() && env.RESEND_FROM_EMAIL?.trim()),
    ga4MeasurementConfigured: Boolean(env.VITE_GA4_MEASUREMENT_ID?.trim()),
    ga4DataApiConfigured: Boolean(env.GA4_PROPERTY_ID?.trim() && env.GA4_SERVICE_ACCOUNT_JSON?.trim()),
  };
}

import { neon } from '@neondatabase/serverless';

export interface DbResult {
  rows: any[];
  rowCount: number;
}

export interface DbClient {
  query(text: string, params?: unknown[]): Promise<DbResult>;
  connect(): Promise<{ query: DbClient['query']; release(): void }>;
}

export function createNeonPool(connectionString: string): DbClient {
  const sql = neon(connectionString);

  async function query(text: string, params: unknown[] = []): Promise<DbResult> {
    const trimmed = text.trim();
    if (/^(BEGIN|COMMIT|ROLLBACK)\b/i.test(trimmed)) {
      return { rows: [], rowCount: 0 };
    }
    if (/^(CREATE|ALTER|DROP)\b/i.test(trimmed) && trimmed.includes(';')) {
      const parts = trimmed
        .split(/;\s*(?:\n|$)/)
        .map((part) => part.trim())
        .filter((part) => part && !part.startsWith('--'));
      let last: DbResult = { rows: [], rowCount: 0 };
      for (const part of parts) last = await query(part, []);
      return last;
    }

    const normalized = params.map((value) => (typeof Buffer !== 'undefined' && Buffer.isBuffer(value) ? value.toString('base64') : value));
    const result = await sql.query(text, normalized, { fullResults: true });
    const rows = Array.isArray(result.rows) ? result.rows : [];
    return { rows, rowCount: typeof result.rowCount === 'number' ? result.rowCount : rows.length };
  }

  return {
    query,
    async connect() {
      return { query, release() {} };
    },
  };
}

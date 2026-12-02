import { neon } from '@neondatabase/serverless';
import { drizzle, type NeonHttpDatabase } from 'drizzle-orm/neon-http';
import * as schema from './schema';

export type Database = NeonHttpDatabase<typeof schema>;

const globalForDb = globalThis as unknown as {
  __phoneticsDb?: Database;
  __phoneticsDbUrl?: string;
};

/**
 * Checks whether a PostgreSQL connection string is configured in DATABASE_URL.
 */
export function isDatabaseConfigured(): boolean {
  const url = process.env.DATABASE_URL?.trim();
  return Boolean(url && /^postgres(ql)?:\/\//i.test(url));
}

/**
 * Lazily creates and caches the Drizzle Neon HTTP client so module imports
 * during Next.js build/prerender do not fail when DATABASE_URL is absent.
 */
export function getDb(): Database {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    throw new Error('DATABASE_URL environment variable is not configured.');
  }

  if (!globalForDb.__phoneticsDb || globalForDb.__phoneticsDbUrl !== url) {
    const sql = neon(url);
    globalForDb.__phoneticsDb = drizzle(sql, { schema });
    globalForDb.__phoneticsDbUrl = url;
  }

  return globalForDb.__phoneticsDb;
}

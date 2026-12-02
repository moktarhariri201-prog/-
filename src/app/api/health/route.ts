import { connection, NextResponse } from 'next/server';
import { sql } from 'drizzle-orm';
import { getDb, isDatabaseConfigured } from '@/db';

export async function GET() {
  await connection();

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      {
        ok: false,
        configured: false,
        error: 'DATABASE_URL is not configured with a PostgreSQL connection string.',
      },
      { status: 503 }
    );
  }

  try {
    const db = getDb();
    await db.execute(sql`SELECT 1`);
    return NextResponse.json({
      ok: true,
      configured: true,
      database: 'neon',
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Database connection failed';
    return NextResponse.json(
      { ok: false, configured: true, error: message },
      { status: 500 }
    );
  }
}

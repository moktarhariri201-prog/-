import { connection, NextResponse } from 'next/server';
import { eq, sql } from 'drizzle-orm';
import { getDb } from '@/db';
import { transcriptionProgress } from '@/db/schema';
import {
  attachProfileCookie,
  databaseUnavailableResponse,
  isDatabaseConfigured,
  resolveOrCreateProfile,
} from '@/lib/learnerProfile';

export async function GET() {
  await connection();
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();

  try {
    const { profile, shouldSetCookie } = await resolveOrCreateProfile();
    const rows = await getDb()
      .select()
      .from(transcriptionProgress)
      .where(eq(transcriptionProgress.profileId, profile.id));

    const solvedIds = rows
      .filter((row) => row.isMastered)
      .map((row) => `${row.accent}:${row.wordId}`);

    const res = NextResponse.json({
      ok: true,
      solvedIds,
      progress: rows,
    });
    return await attachProfileCookie(res, profile.id, shouldSetCookie);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to load transcription progress';
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();

  try {
    const body = (await request.json().catch(() => null)) as {
      wordId?: unknown;
      accent?: unknown;
      isMastered?: unknown;
      submittedIpa?: unknown;
    } | null;

    if (
      !body ||
      typeof body.wordId !== 'string' ||
      !body.wordId.trim() ||
      (body.accent !== 'RP' && body.accent !== 'GA') ||
      typeof body.isMastered !== 'boolean'
    ) {
      return NextResponse.json(
        { ok: false, error: 'wordId, accent (RP|GA), and isMastered (boolean) are required.' },
        { status: 400 }
      );
    }

    const wordId = body.wordId.trim().slice(0, 120);
    const accent = body.accent;
    const isMastered = body.isMastered;
    const submittedIpa =
      typeof body.submittedIpa === 'string' ? body.submittedIpa.slice(0, 120) : null;

    const { profile, shouldSetCookie } = await resolveOrCreateProfile();
    const now = new Date();

    const [record] = await getDb()
      .insert(transcriptionProgress)
      .values({
        profileId: profile.id,
        wordId,
        accent,
        attemptsCount: 1,
        isMastered,
        lastSubmittedIpa: submittedIpa,
        masteredAt: isMastered ? now : null,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: [
          transcriptionProgress.profileId,
          transcriptionProgress.wordId,
          transcriptionProgress.accent,
        ],
        set: {
          attemptsCount: sql`${transcriptionProgress.attemptsCount} + 1`,
          isMastered: sql`${transcriptionProgress.isMastered} OR ${isMastered}`,
          lastSubmittedIpa: submittedIpa,
          masteredAt: isMastered
            ? sql`COALESCE(${transcriptionProgress.masteredAt}, ${now})`
            : transcriptionProgress.masteredAt,
          updatedAt: now,
        },
      })
      .returning();

    const res = NextResponse.json({
      ok: true,
      record,
      solvedKey: record.isMastered ? `${record.accent}:${record.wordId}` : null,
    });
    return await attachProfileCookie(res, profile.id, shouldSetCookie);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to save transcription progress';
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}

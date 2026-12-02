import { connection, NextResponse } from 'next/server';
import { and, desc, eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { quizMistakes, quizStats } from '@/db/schema';
import {
  attachProfileCookie,
  databaseUnavailableResponse,
  isDatabaseConfigured,
  resolveOrCreateProfile,
} from '@/lib/learnerProfile';

function formatStats(row: typeof quizStats.$inferSelect | undefined) {
  return {
    answeredCount: row?.answeredCount ?? 0,
    correctCount: row?.correctCount ?? 0,
    streak: row?.currentStreak ?? 0,
    bestStreak: row?.bestStreak ?? 0,
  };
}

export async function GET() {
  await connection();
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();

  try {
    const { profile, shouldSetCookie } = await resolveOrCreateProfile();
    const db = getDb();

    const [statsRows, mistakeRows] = await Promise.all([
      db.select().from(quizStats).where(eq(quizStats.profileId, profile.id)).limit(1),
      db
        .select()
        .from(quizMistakes)
        .where(eq(quizMistakes.profileId, profile.id))
        .orderBy(desc(quizMistakes.createdAt))
        .limit(100),
    ]);

    const res = NextResponse.json({
      ok: true,
      stats: formatStats(statsRows[0]),
      mistakes: mistakeRows,
    });
    return await attachProfileCookie(res, profile.id, shouldSetCookie);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to load quiz data';
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();

  try {
    const body = (await request.json().catch(() => null)) as {
      action?: unknown;
      isCorrect?: unknown;
      mistake?: {
        mode?: unknown;
        prompt?: unknown;
        userAnswer?: unknown;
        correctAnswer?: unknown;
        explanation?: unknown;
        audioWord?: unknown;
        accent?: unknown;
      };
    } | null;

    if (!body || typeof body !== 'object') {
      return NextResponse.json({ ok: false, error: 'Invalid JSON body' }, { status: 400 });
    }

    const { profile, shouldSetCookie } = await resolveOrCreateProfile();
    const db = getDb();

    if (body.action === 'reset') {
      const now = new Date();
      const [resetStats] = await db
        .insert(quizStats)
        .values({
          profileId: profile.id,
          answeredCount: 0,
          correctCount: 0,
          currentStreak: 0,
          bestStreak: 0,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: quizStats.profileId,
          set: {
            answeredCount: 0,
            correctCount: 0,
            currentStreak: 0,
            bestStreak: 0,
            updatedAt: now,
          },
        })
        .returning();

      await db.delete(quizMistakes).where(eq(quizMistakes.profileId, profile.id));

      const res = NextResponse.json({
        ok: true,
        stats: formatStats(resetStats),
        mistakes: [],
      });
      return await attachProfileCookie(res, profile.id, shouldSetCookie);
    }

    if (typeof body.isCorrect !== 'boolean') {
      return NextResponse.json(
        { ok: false, error: 'isCorrect (boolean) is required.' },
        { status: 400 }
      );
    }

    const existingRows = await db
      .select()
      .from(quizStats)
      .where(eq(quizStats.profileId, profile.id))
      .limit(1);

    const prev = existingRows[0];
    const nextAnswered = (prev?.answeredCount ?? 0) + 1;
    const nextCorrect = (prev?.correctCount ?? 0) + (body.isCorrect ? 1 : 0);
    const nextStreak = body.isCorrect ? (prev?.currentStreak ?? 0) + 1 : 0;
    const nextBestStreak = Math.max(prev?.bestStreak ?? 0, nextStreak);
    const now = new Date();

    const [savedStats] = await db
      .insert(quizStats)
      .values({
        profileId: profile.id,
        answeredCount: nextAnswered,
        correctCount: nextCorrect,
        currentStreak: nextStreak,
        bestStreak: nextBestStreak,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: quizStats.profileId,
        set: {
          answeredCount: nextAnswered,
          correctCount: nextCorrect,
          currentStreak: nextStreak,
          bestStreak: nextBestStreak,
          updatedAt: now,
        },
      })
      .returning();

    let savedMistake = null;
    if (!body.isCorrect && body.mistake && typeof body.mistake === 'object') {
      const m = body.mistake;
      const mode = m.mode === 'minimal-pairs' ? 'minimal-pairs' : 'articulatory';
      const accent = m.accent === 'GA' ? 'GA' : 'RP';
      if (
        typeof m.prompt === 'string' &&
        typeof m.userAnswer === 'string' &&
        typeof m.correctAnswer === 'string' &&
        typeof m.explanation === 'string'
      ) {
        const [inserted] = await db
          .insert(quizMistakes)
          .values({
            profileId: profile.id,
            mode,
            prompt: m.prompt.slice(0, 500),
            userAnswer: m.userAnswer.slice(0, 300),
            correctAnswer: m.correctAnswer.slice(0, 300),
            explanation: m.explanation.slice(0, 1000),
            audioWord: typeof m.audioWord === 'string' ? m.audioWord.slice(0, 120) : null,
            accent,
            isResolved: false,
          })
          .returning();
        savedMistake = inserted;
      }
    }

    const res = NextResponse.json({
      ok: true,
      stats: formatStats(savedStats),
      mistake: savedMistake,
    });
    return await attachProfileCookie(res, profile.id, shouldSetCookie);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to save quiz outcome';
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();

  try {
    const body = (await request.json().catch(() => null)) as {
      mistakeId?: unknown;
      isResolved?: unknown;
    } | null;

    const mistakeId = Number(body?.mistakeId);
    if (!Number.isInteger(mistakeId) || mistakeId <= 0) {
      return NextResponse.json(
        { ok: false, error: 'Valid numeric mistakeId is required.' },
        { status: 400 }
      );
    }

    const isResolved = typeof body?.isResolved === 'boolean' ? body.isResolved : true;
    const { profile, shouldSetCookie } = await resolveOrCreateProfile();

    const [updated] = await getDb()
      .update(quizMistakes)
      .set({ isResolved })
      .where(and(eq(quizMistakes.id, mistakeId), eq(quizMistakes.profileId, profile.id)))
      .returning();

    if (!updated) {
      const notFoundRes = NextResponse.json(
        { ok: false, error: 'Mistake record not found.' },
        { status: 404 }
      );
      return await attachProfileCookie(notFoundRes, profile.id, shouldSetCookie);
    }

    const res = NextResponse.json({ ok: true, mistake: updated });
    return await attachProfileCookie(res, profile.id, shouldSetCookie);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to update mistake';
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}

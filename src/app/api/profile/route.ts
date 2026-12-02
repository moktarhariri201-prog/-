import { connection, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { learnerProfiles } from '@/db/schema';
import {
  attachProfileCookie,
  databaseUnavailableResponse,
  isDatabaseConfigured,
  resolveOrCreateProfile,
} from '@/lib/learnerProfile';

function serializeProfile(profile: typeof learnerProfiles.$inferSelect) {
  return {
    id: profile.id,
    preferredAccent: profile.preferredAccent,
    preferredRate: profile.preferredRate === '0.7' ? 0.7 : 1.0,
    updatedAt: profile.updatedAt,
  };
}

export async function GET() {
  await connection();
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();

  try {
    const { profile, shouldSetCookie } = await resolveOrCreateProfile();
    const res = NextResponse.json({ ok: true, profile: serializeProfile(profile) });
    return await attachProfileCookie(res, profile.id, shouldSetCookie);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to load profile';
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();

  try {
    const body = (await request.json().catch(() => null)) as {
      preferredAccent?: unknown;
      preferredRate?: unknown;
    } | null;

    if (!body || typeof body !== 'object') {
      return NextResponse.json({ ok: false, error: 'Invalid JSON body' }, { status: 400 });
    }

    const updates: Partial<{
      preferredAccent: 'RP' | 'GA';
      preferredRate: '1.0' | '0.7';
      updatedAt: Date;
    }> = {};

    if (body.preferredAccent !== undefined) {
      if (body.preferredAccent !== 'RP' && body.preferredAccent !== 'GA') {
        return NextResponse.json({ ok: false, error: 'Invalid accent' }, { status: 400 });
      }
      updates.preferredAccent = body.preferredAccent;
    }

    if (body.preferredRate !== undefined) {
      if (body.preferredRate === 0.7 || body.preferredRate === '0.7') {
        updates.preferredRate = '0.7';
      } else if (body.preferredRate === 1 || body.preferredRate === 1.0 || body.preferredRate === '1.0') {
        updates.preferredRate = '1.0';
      } else {
        return NextResponse.json({ ok: false, error: 'Invalid rate' }, { status: 400 });
      }
    }

    const { profile, shouldSetCookie } = await resolveOrCreateProfile();
    let finalProfile = profile;

    if (Object.keys(updates).length > 0) {
      updates.updatedAt = new Date();
      const [updated] = await getDb()
        .update(learnerProfiles)
        .set(updates)
        .where(eq(learnerProfiles.id, profile.id))
        .returning();
      if (updated) {
        finalProfile = updated;
      }
    }

    const res = NextResponse.json({ ok: true, profile: serializeProfile(finalProfile) });
    return await attachProfileCookie(res, finalProfile.id, shouldSetCookie);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to update profile';
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}

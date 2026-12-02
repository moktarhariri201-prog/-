import { cookies, headers } from 'next/headers';
import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb, isDatabaseConfigured } from '@/db';
import { learnerProfiles, type LearnerProfile } from '@/db/schema';

export const PROFILE_COOKIE_NAME = 'pf_profile_id';
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidUuid(value: string | undefined | null): value is string {
  return Boolean(value && UUID_REGEX.test(value));
}

export interface ResolvedProfile {
  profile: LearnerProfile;
  shouldSetCookie: boolean;
}

/**
 * Resolves the current learner profile from the HTTP-only cookie or creates a
 * new anonymous profile in Neon PostgreSQL if none exists.
 */
export async function resolveOrCreateProfile(): Promise<ResolvedProfile> {
  const db = getDb();
  const cookieStore = await cookies();
  const cookieId = cookieStore.get(PROFILE_COOKIE_NAME)?.value;

  if (isValidUuid(cookieId)) {
    const existing = await db
      .select()
      .from(learnerProfiles)
      .where(eq(learnerProfiles.id, cookieId))
      .limit(1);

    if (existing[0]) {
      return { profile: existing[0], shouldSetCookie: false };
    }
  }

  const [created] = await db.insert(learnerProfiles).values({}).returning();
  return { profile: created, shouldSetCookie: true };
}

/**
 * Attaches the profile cookie to a NextResponse when a new profile was created.
 * Sets `secure: true` only when served over HTTPS (e.g. Vercel) so `next start`
 * over http://localhost continues to persist cookies during local verification.
 */
export async function attachProfileCookie(
  response: NextResponse,
  profileId: string,
  shouldSetCookie: boolean
): Promise<NextResponse> {
  if (shouldSetCookie) {
    const headerStore = await headers();
    const forwardedProto = headerStore.get('x-forwarded-proto');
    const isHttps =
      forwardedProto === 'https' ||
      Boolean(headerStore.get('origin')?.startsWith('https://'));

    response.cookies.set({
      name: PROFILE_COOKIE_NAME,
      value: profileId,
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      secure: isHttps,
      maxAge: 60 * 60 * 24 * 365,
    });
  }
  return response;
}

/**
 * Returns a consistent 503 response when DATABASE_URL is not configured yet.
 */
export function databaseUnavailableResponse() {
  return NextResponse.json(
    { ok: false, configured: false, error: 'Database is not configured' },
    { status: 503 }
  );
}

export { isDatabaseConfigured };

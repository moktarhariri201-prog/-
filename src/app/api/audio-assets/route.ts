import { connection, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb, isDatabaseConfigured } from '@/db';
import { customAudioAssets } from '@/db/schema';

export async function GET() {
  await connection();

  if (!isDatabaseConfigured()) {
    return NextResponse.json({
      ok: true,
      configured: false,
      assets: [],
      words: {},
      phonemes: {},
    });
  }

  try {
    const assets = await getDb()
      .select()
      .from(customAudioAssets)
      .where(eq(customAudioAssets.isActive, true));

    const words: Record<string, Partial<Record<'RP' | 'GA' | 'SHARED', string>>> = {};
    const phonemes: Record<string, Partial<Record<'RP' | 'GA' | 'SHARED', string>>> = {};

    for (const asset of assets) {
      const bucket = asset.targetType === 'word' ? words : phonemes;
      const key = asset.targetKey.toLowerCase();
      if (!bucket[key]) {
        bucket[key] = {};
      }
      bucket[key][asset.accent] = asset.audioUrl;
    }

    return NextResponse.json({
      ok: true,
      configured: true,
      assets,
      words,
      phonemes,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to load audio assets';
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}

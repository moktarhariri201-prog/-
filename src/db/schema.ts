import {
  boolean,
  index,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

export const learnerProfiles = pgTable('learner_profiles', {
  id: uuid('id').defaultRandom().primaryKey(),
  preferredAccent: text('preferred_accent').$type<'RP' | 'GA'>().notNull().default('RP'),
  preferredRate: text('preferred_rate').$type<'1.0' | '0.7'>().notNull().default('1.0'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const transcriptionProgress = pgTable(
  'transcription_progress',
  {
    id: serial('id').primaryKey(),
    profileId: uuid('profile_id')
      .notNull()
      .references(() => learnerProfiles.id, { onDelete: 'cascade' }),
    wordId: text('word_id').notNull(),
    accent: text('accent').$type<'RP' | 'GA'>().notNull(),
    attemptsCount: integer('attempts_count').notNull().default(0),
    isMastered: boolean('is_mastered').notNull().default(false),
    lastSubmittedIpa: text('last_submitted_ipa'),
    masteredAt: timestamp('mastered_at', { withTimezone: true }),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('transcription_profile_word_accent_idx').on(
      table.profileId,
      table.wordId,
      table.accent
    ),
  ]
);

export const quizStats = pgTable('quiz_stats', {
  profileId: uuid('profile_id')
    .primaryKey()
    .references(() => learnerProfiles.id, { onDelete: 'cascade' }),
  answeredCount: integer('answered_count').notNull().default(0),
  correctCount: integer('correct_count').notNull().default(0),
  currentStreak: integer('current_streak').notNull().default(0),
  bestStreak: integer('best_streak').notNull().default(0),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const quizMistakes = pgTable(
  'quiz_mistakes',
  {
    id: serial('id').primaryKey(),
    profileId: uuid('profile_id')
      .notNull()
      .references(() => learnerProfiles.id, { onDelete: 'cascade' }),
    mode: text('mode').$type<'articulatory' | 'minimal-pairs'>().notNull(),
    prompt: text('prompt').notNull(),
    userAnswer: text('user_answer').notNull(),
    correctAnswer: text('correct_answer').notNull(),
    explanation: text('explanation').notNull(),
    audioWord: text('audio_word'),
    accent: text('accent').$type<'RP' | 'GA'>().notNull(),
    isResolved: boolean('is_resolved').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('quiz_mistakes_profile_resolved_idx').on(
      table.profileId,
      table.isResolved,
      table.createdAt
    ),
  ]
);

export const customAudioAssets = pgTable(
  'custom_audio_assets',
  {
    id: serial('id').primaryKey(),
    targetType: text('target_type').$type<'word' | 'phoneme'>().notNull(),
    targetKey: text('target_key').notNull(),
    accent: text('accent').$type<'RP' | 'GA' | 'SHARED'>().notNull(),
    audioUrl: text('audio_url').notNull(),
    speakerName: text('speaker_name'),
    sourceType: text('source_type')
      .$type<'custom_recording' | 'teacher_clip'>()
      .notNull()
      .default('custom_recording'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('audio_assets_target_accent_idx').on(
      table.targetType,
      table.targetKey,
      table.accent
    ),
  ]
);

export type LearnerProfile = typeof learnerProfiles.$inferSelect;
export type TranscriptionProgressRow = typeof transcriptionProgress.$inferSelect;
export type QuizStatsRow = typeof quizStats.$inferSelect;
export type QuizMistakeRow = typeof quizMistakes.$inferSelect;
export type CustomAudioAssetRow = typeof customAudioAssets.$inferSelect;

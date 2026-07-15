import { integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const dailyMetrics = sqliteTable('daily_metrics', {
  date: text('date').primaryKey(),
  steps: integer('steps'),
  activeEnergyKcal: real('active_energy_kcal'),
  exerciseMinutes: real('exercise_minutes'),
  restingHeartRate: real('resting_heart_rate'),
  hrvMs: real('hrv_ms'),
  respiratoryRate: real('respiratory_rate'),
  sleepStart: text('sleep_start'),
  sleepEnd: text('sleep_end'),
  sleepTotalMinutes: real('sleep_total_minutes'),
  sleepDeepMinutes: real('sleep_deep_minutes'),
  sleepCoreMinutes: real('sleep_core_minutes'),
  sleepRemMinutes: real('sleep_rem_minutes'),
  sleepAwakeMinutes: real('sleep_awake_minutes'),
  workoutsJson: text('workouts_json'),
  rawJson: text('raw_json').notNull(),
  ingestedAt: text('ingested_at').notNull(),
});

export const ingestedFiles = sqliteTable('ingested_files', {
  filename: text('filename').primaryKey(),
  status: text('status', { enum: ['ok', 'error'] }).notNull(),
  message: text('message'),
  ingestedAt: text('ingested_at').notNull(),
});

export const weeklyInsights = sqliteTable('weekly_insights', {
  weekStart: text('week_start').primaryKey(),
  summary: text('summary').notNull(),
  keepDoingJson: text('keep_doing_json').notNull(),
  stopDoingJson: text('stop_doing_json').notNull(),
  model: text('model').notNull(),
  generatedAt: text('generated_at').notNull(),
});

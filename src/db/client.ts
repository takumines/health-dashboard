import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import * as schema from './schema';

export type Db = BetterSQLite3Database<typeof schema>;

const DDL = `
CREATE TABLE IF NOT EXISTS daily_metrics (
  date TEXT PRIMARY KEY,
  steps INTEGER,
  active_energy_kcal REAL,
  exercise_minutes REAL,
  resting_heart_rate REAL,
  hrv_ms REAL,
  respiratory_rate REAL,
  sleep_start TEXT,
  sleep_end TEXT,
  sleep_total_minutes REAL,
  sleep_deep_minutes REAL,
  sleep_core_minutes REAL,
  sleep_rem_minutes REAL,
  sleep_awake_minutes REAL,
  workouts_json TEXT,
  raw_json TEXT NOT NULL,
  ingested_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS ingested_files (
  filename TEXT PRIMARY KEY,
  status TEXT NOT NULL,
  message TEXT,
  ingested_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS weekly_insights (
  week_start TEXT PRIMARY KEY,
  summary TEXT NOT NULL,
  keep_doing_json TEXT NOT NULL,
  stop_doing_json TEXT NOT NULL,
  model TEXT NOT NULL,
  generated_at TEXT NOT NULL
);
`;

export function createDb(dbPath: string): Db {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const sqlite = new Database(dbPath);
  sqlite.exec(DDL);
  return drizzle(sqlite, { schema });
}

let singleton: Db | null = null;

export function getDb(): Db {
  if (!singleton) {
    singleton = createDb(process.env.DB_PATH ?? './data/health.db');
  }
  return singleton;
}

import fs from 'node:fs/promises';
import path from 'node:path';
import { eq } from 'drizzle-orm';
import { type Db } from '@/db/client';
import { dailyMetrics, ingestedFiles } from '@/db/schema';
import { ParseError, parseExportJson } from './parser';
import type { DailyMetrics } from './types';

export type IngestResult = {
  imported: number;
  skipped: number;
  failures: { file: string; message: string }[];
};

export function upsertDaily(db: Db, daily: DailyMetrics, rawJson: string, now: string): void {
  const row = {
    date: daily.date,
    steps: daily.steps ?? null,
    activeEnergyKcal: daily.activeEnergyKcal ?? null,
    exerciseMinutes: daily.exerciseMinutes ?? null,
    restingHeartRate: daily.restingHeartRate ?? null,
    hrvMs: daily.hrvMs ?? null,
    respiratoryRate: daily.respiratoryRate ?? null,
    sleepStart: daily.sleepStart ?? null,
    sleepEnd: daily.sleepEnd ?? null,
    sleepTotalMinutes: daily.sleepTotalMinutes ?? null,
    sleepDeepMinutes: daily.sleepStages?.deep ?? null,
    sleepCoreMinutes: daily.sleepStages?.core ?? null,
    sleepRemMinutes: daily.sleepStages?.rem ?? null,
    sleepAwakeMinutes: daily.sleepStages?.awake ?? null,
    workoutsJson: daily.workouts ? JSON.stringify(daily.workouts) : null,
    rawJson,
    ingestedAt: now,
  };
  db.insert(dailyMetrics)
    .values(row)
    .onConflictDoUpdate({ target: dailyMetrics.date, set: row })
    .run();
}

function recordFile(db: Db, filename: string, status: 'ok' | 'error', message: string | null, now: string): void {
  const row = { filename, status, message, ingestedAt: now };
  db.insert(ingestedFiles)
    .values(row)
    .onConflictDoUpdate({ target: ingestedFiles.filename, set: row })
    .run();
}

export async function runIngest(db: Db, dir: string): Promise<IngestResult> {
  const result: IngestResult = { imported: 0, skipped: 0, failures: [] };
  let entries: string[];
  try {
    entries = await fs.readdir(dir);
  } catch {
    result.failures.push({ file: dir, message: 'エクスポートフォルダを読み取れません' });
    return result;
  }

  const ingested = new Set(
    db
      .select({ filename: ingestedFiles.filename })
      .from(ingestedFiles)
      .where(eq(ingestedFiles.status, 'ok'))
      .all()
      .map((r) => r.filename),
  );
  const now = new Date().toISOString();

  for (const name of entries.sort()) {
    if (!name.endsWith('.json')) continue;
    if (ingested.has(name)) {
      result.skipped++;
      continue;
    }
    try {
      const content = await fs.readFile(path.join(dir, name), 'utf8');
      const daily = parseExportJson(content);
      upsertDaily(db, daily, content, now);
      recordFile(db, name, 'ok', null, now);
      result.imported++;
    } catch (err) {
      const message = err instanceof ParseError ? err.message : String(err);
      recordFile(db, name, 'error', message, now);
      result.failures.push({ file: name, message });
    }
  }
  return result;
}

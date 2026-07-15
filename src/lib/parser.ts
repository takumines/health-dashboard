import type { DailyMetrics, SleepStages, Workout } from './types';

export class ParseError extends Error {}

function num(v: unknown): number | undefined {
  return typeof v === 'number' && Number.isFinite(v) ? v : undefined;
}

function str(v: unknown): string | undefined {
  return typeof v === 'string' && v.length > 0 ? v : undefined;
}

function parseStages(v: unknown): SleepStages | undefined {
  if (typeof v !== 'object' || v === null) return undefined;
  const o = v as Record<string, unknown>;
  const stages: SleepStages = {};
  for (const key of ['deep', 'core', 'rem', 'awake'] as const) {
    const value = num(o[key]);
    if (value !== undefined) stages[key] = value;
  }
  return Object.keys(stages).length > 0 ? stages : undefined;
}

function parseWorkouts(v: unknown): Workout[] | undefined {
  if (!Array.isArray(v)) return undefined;
  const workouts: Workout[] = [];
  for (const item of v) {
    if (typeof item !== 'object' || item === null) continue;
    const o = item as Record<string, unknown>;
    const type = str(o.type);
    const minutes = num(o.minutes);
    if (type === undefined || minutes === undefined) continue;
    const workout: Workout = { type, minutes };
    const kcal = num(o.kcal);
    if (kcal !== undefined) workout.kcal = kcal;
    workouts.push(workout);
  }
  return workouts.length > 0 ? workouts : undefined;
}

export function parseExportJson(content: string): DailyMetrics {
  let raw: unknown;
  try {
    raw = JSON.parse(content);
  } catch {
    throw new ParseError('JSONとして解析できません');
  }
  if (typeof raw !== 'object' || raw === null) throw new ParseError('オブジェクトではありません');
  const obj = raw as Record<string, unknown>;
  const date = obj.date;
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new ParseError('date (YYYY-MM-DD) がありません');
  }

  const m = (typeof obj.metrics === 'object' && obj.metrics !== null ? obj.metrics : {}) as Record<string, unknown>;
  const sleep = (typeof m.sleep === 'object' && m.sleep !== null ? m.sleep : {}) as Record<string, unknown>;

  const daily: DailyMetrics = { date };
  const assign = <K extends keyof DailyMetrics>(key: K, value: DailyMetrics[K] | undefined) => {
    if (value !== undefined) daily[key] = value;
  };
  assign('steps', num(m.steps));
  assign('activeEnergyKcal', num(m.activeEnergyKcal));
  assign('exerciseMinutes', num(m.exerciseMinutes));
  assign('restingHeartRate', num(m.restingHeartRate));
  assign('hrvMs', num(m.hrvMs));
  assign('respiratoryRate', num(m.respiratoryRate));
  assign('sleepStart', str(sleep.start));
  assign('sleepEnd', str(sleep.end));
  assign('sleepTotalMinutes', num(sleep.totalMinutes));
  assign('sleepStages', parseStages(sleep.stages));
  assign('workouts', parseWorkouts(m.workouts));
  return daily;
}

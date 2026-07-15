import { and, gte, lte } from 'drizzle-orm';
import { type Db } from '@/db/client';
import { dailyMetrics } from '@/db/schema';
import type { DailyMetrics, Workout } from './types';

export function weekStartOf(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  const offset = (d.getUTCDay() + 6) % 7; // 月曜=0
  d.setUTCDate(d.getUTCDate() - offset);
  return d.toISOString().slice(0, 10);
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export type WeeklyMetrics = {
  weekStart: string;
  daysWithData: number;
  avgSleepMinutes: number | null;
  avgSleepDeepMinutes: number | null;
  avgSleepCoreMinutes: number | null;
  avgSleepRemMinutes: number | null;
  avgRestingHeartRate: number | null;
  avgHrvMs: number | null;
  avgRespiratoryRate: number | null;
  avgSteps: number | null;
  totalSteps: number | null;
  totalExerciseMinutes: number | null;
  totalActiveEnergyKcal: number | null;
  workoutCount: number;
};

export const METRIC_KEYS = [
  'avgSleepMinutes',
  'avgRestingHeartRate',
  'avgHrvMs',
  'avgRespiratoryRate',
  'avgSteps',
  'totalExerciseMinutes',
  'totalActiveEnergyKcal',
  'workoutCount',
] as const;

export type MetricKey = (typeof METRIC_KEYS)[number];

export type MetricDiff = {
  current: number | null;
  previous: number | null;
  diff: number | null;
  direction: 'up' | 'down' | 'flat' | null;
};

export type WeeklyComparison = {
  weekStart: string;
  prevWeekStart: string | null;
  metrics: Record<MetricKey, MetricDiff>;
};

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

function avg(values: (number | undefined)[]): number | null {
  const xs = values.filter((v): v is number => v !== undefined);
  return xs.length === 0 ? null : round1(xs.reduce((a, b) => a + b, 0) / xs.length);
}

function total(values: (number | undefined)[]): number | null {
  const xs = values.filter((v): v is number => v !== undefined);
  return xs.length === 0 ? null : round1(xs.reduce((a, b) => a + b, 0));
}

export function aggregateWeek(weekStart: string, days: DailyMetrics[]): WeeklyMetrics {
  return {
    weekStart,
    daysWithData: days.length,
    avgSleepMinutes: avg(days.map((d) => d.sleepTotalMinutes)),
    avgSleepDeepMinutes: avg(days.map((d) => d.sleepStages?.deep)),
    avgSleepCoreMinutes: avg(days.map((d) => d.sleepStages?.core)),
    avgSleepRemMinutes: avg(days.map((d) => d.sleepStages?.rem)),
    avgRestingHeartRate: avg(days.map((d) => d.restingHeartRate)),
    avgHrvMs: avg(days.map((d) => d.hrvMs)),
    avgRespiratoryRate: avg(days.map((d) => d.respiratoryRate)),
    avgSteps: avg(days.map((d) => d.steps)),
    totalSteps: total(days.map((d) => d.steps)),
    totalExerciseMinutes: total(days.map((d) => d.exerciseMinutes)),
    totalActiveEnergyKcal: total(days.map((d) => d.activeEnergyKcal)),
    workoutCount: days.reduce((n, d) => n + (d.workouts?.length ?? 0), 0),
  };
}

export function compareWeeks(current: WeeklyMetrics, previous: WeeklyMetrics | null): WeeklyComparison {
  const metrics = {} as Record<MetricKey, MetricDiff>;
  for (const key of METRIC_KEYS) {
    const cur = current[key];
    const prev = previous ? previous[key] : null;
    const diff = cur !== null && prev !== null ? round1(cur - prev) : null;
    metrics[key] = {
      current: cur,
      previous: prev,
      diff,
      direction: diff === null ? null : diff > 0 ? 'up' : diff < 0 ? 'down' : 'flat',
    };
  }
  return { weekStart: current.weekStart, prevWeekStart: previous?.weekStart ?? null, metrics };
}

type DailyRow = typeof dailyMetrics.$inferSelect;

export function rowToDaily(row: DailyRow): DailyMetrics {
  const stages = {
    ...(row.sleepDeepMinutes !== null ? { deep: row.sleepDeepMinutes } : {}),
    ...(row.sleepCoreMinutes !== null ? { core: row.sleepCoreMinutes } : {}),
    ...(row.sleepRemMinutes !== null ? { rem: row.sleepRemMinutes } : {}),
    ...(row.sleepAwakeMinutes !== null ? { awake: row.sleepAwakeMinutes } : {}),
  };
  return {
    date: row.date,
    ...(row.steps !== null ? { steps: row.steps } : {}),
    ...(row.activeEnergyKcal !== null ? { activeEnergyKcal: row.activeEnergyKcal } : {}),
    ...(row.exerciseMinutes !== null ? { exerciseMinutes: row.exerciseMinutes } : {}),
    ...(row.restingHeartRate !== null ? { restingHeartRate: row.restingHeartRate } : {}),
    ...(row.hrvMs !== null ? { hrvMs: row.hrvMs } : {}),
    ...(row.respiratoryRate !== null ? { respiratoryRate: row.respiratoryRate } : {}),
    ...(row.sleepStart !== null ? { sleepStart: row.sleepStart } : {}),
    ...(row.sleepEnd !== null ? { sleepEnd: row.sleepEnd } : {}),
    ...(row.sleepTotalMinutes !== null ? { sleepTotalMinutes: row.sleepTotalMinutes } : {}),
    ...(Object.keys(stages).length > 0 ? { sleepStages: stages } : {}),
    ...(row.workoutsJson !== null ? { workouts: JSON.parse(row.workoutsJson) as Workout[] } : {}),
  };
}

export function loadWeeklySeries(db: Db, lastWeekStart: string, numWeeks: number): WeeklyMetrics[] {
  const from = addDays(lastWeekStart, -7 * (numWeeks - 1));
  const to = addDays(lastWeekStart, 6);
  const rows = db
    .select()
    .from(dailyMetrics)
    .where(and(gte(dailyMetrics.date, from), lte(dailyMetrics.date, to)))
    .all();
  const byWeek = new Map<string, DailyMetrics[]>();
  for (const row of rows) {
    const ws = weekStartOf(row.date);
    const list = byWeek.get(ws) ?? [];
    list.push(rowToDaily(row));
    byWeek.set(ws, list);
  }
  const series: WeeklyMetrics[] = [];
  for (let i = 0; i < numWeeks; i++) {
    const ws = addDays(from, i * 7);
    series.push(aggregateWeek(ws, byWeek.get(ws) ?? []));
  }
  return series;
}

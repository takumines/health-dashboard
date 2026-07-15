import type { DailyMetrics, SleepStages, Workout } from './types';

// DailyMetrics を取り込みJSON契約（parser.ts が読む形式）に変換する
export function dailyToExportJson(daily: DailyMetrics): { date: string; metrics: Record<string, unknown> } {
  const { date, sleepStart, sleepEnd, sleepTotalMinutes, sleepStages, ...rest } = daily;
  const sleep = {
    ...(sleepStart !== undefined ? { start: sleepStart } : {}),
    ...(sleepEnd !== undefined ? { end: sleepEnd } : {}),
    ...(sleepTotalMinutes !== undefined ? { totalMinutes: sleepTotalMinutes } : {}),
    ...(sleepStages !== undefined ? { stages: sleepStages } : {}),
  };
  const { date: _unused, ...metrics } = { ...rest, date };
  return {
    date,
    metrics: { ...metrics, ...(Object.keys(sleep).length > 0 ? { sleep } : {}) },
  };
}

// ヘルスケアアプリの手動エクスポート(export.xml)を1行ずつ読み、日次のDailyMetricsに集計する。
// - 歩数: iPhone/Watchの二重計上を避けるため、ソース別の日合計のうち最大値を採用
// - 消費カロリー/エクササイズ: Apple集計済みのActivitySummaryを使用
// - 心拍系(安静時心拍/HRV/呼吸数): 日平均
// - 睡眠: 起床日に紐づけ、夜ごとに就寝時間が最長のソースのみ採用（InBedは睡眠に数えない）

type Avg = { sum: number; count: number };

type SleepBySource = {
  asleepMinutes: number;
  awakeMinutes: number;
  stages: { deep: number; core: number; rem: number };
  start: string | null;
  end: string | null;
};

const STAGE_BY_VALUE: Record<string, 'deep' | 'core' | 'rem'> = {
  HKCategoryValueSleepAnalysisAsleepDeep: 'deep',
  HKCategoryValueSleepAnalysisAsleepCore: 'core',
  HKCategoryValueSleepAnalysisAsleepREM: 'rem',
};

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

function parseAttrs(line: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  for (const m of line.matchAll(/([\w:-]+)="([^"]*)"/g)) {
    attrs[m[1]] = m[2];
  }
  return attrs;
}

// "2026-07-14 09:00:00 +0900" → "2026-07-14T09:00:00+09:00"
function toIso(appleDate: string): string {
  return appleDate.replace(' ', 'T').replace(/ ([+-])(\d{2})(\d{2})$/, '$1$2:$3');
}

function dateOf(appleDate: string): string {
  return appleDate.slice(0, 10);
}

function minutesBetween(startIso: string, endIso: string): number {
  return (Date.parse(endIso) - Date.parse(startIso)) / 60000;
}

export class AppleExportAggregator {
  private stepsByDaySource = new Map<string, Map<string, number>>();
  private activity = new Map<string, { kcal?: number; exerciseMinutes?: number }>();
  private avgs = {
    restingHeartRate: new Map<string, Avg>(),
    hrvMs: new Map<string, Avg>(),
    respiratoryRate: new Map<string, Avg>(),
  };
  private sleepByNight = new Map<string, Map<string, SleepBySource>>();
  private workouts = new Map<string, Workout[]>();

  addLine(rawLine: string): void {
    const line = rawLine.trimStart();
    if (line.startsWith('<Record ')) this.addRecord(parseAttrs(line));
    else if (line.startsWith('<ActivitySummary ')) this.addActivitySummary(parseAttrs(line));
    else if (line.startsWith('<Workout ')) this.addWorkout(parseAttrs(line));
  }

  private addRecord(a: Record<string, string>): void {
    switch (a.type) {
      case 'HKQuantityTypeIdentifierStepCount':
        return this.addSteps(a);
      case 'HKQuantityTypeIdentifierRestingHeartRate':
        return this.addAvg(this.avgs.restingHeartRate, a);
      case 'HKQuantityTypeIdentifierHeartRateVariabilitySDNN':
        return this.addAvg(this.avgs.hrvMs, a);
      case 'HKQuantityTypeIdentifierRespiratoryRate':
        return this.addAvg(this.avgs.respiratoryRate, a);
      case 'HKCategoryTypeIdentifierSleepAnalysis':
        return this.addSleep(a);
    }
  }

  private addSteps(a: Record<string, string>): void {
    const value = Number(a.value);
    if (!a.startDate || !Number.isFinite(value)) return;
    const date = dateOf(a.startDate);
    const source = a.sourceName ?? 'unknown';
    const bySource = this.stepsByDaySource.get(date) ?? new Map<string, number>();
    bySource.set(source, (bySource.get(source) ?? 0) + value);
    this.stepsByDaySource.set(date, bySource);
  }

  private addAvg(map: Map<string, Avg>, a: Record<string, string>): void {
    const value = Number(a.value);
    if (!a.startDate || !Number.isFinite(value)) return;
    const date = dateOf(a.startDate);
    const avg = map.get(date) ?? { sum: 0, count: 0 };
    avg.sum += value;
    avg.count += 1;
    map.set(date, avg);
  }

  private addSleep(a: Record<string, string>): void {
    const value = a.value ?? '';
    if (!a.startDate || !a.endDate) return;
    const isAsleep = value.startsWith('HKCategoryValueSleepAnalysisAsleep');
    const isAwake = value === 'HKCategoryValueSleepAnalysisAwake';
    if (!isAsleep && !isAwake) return; // InBedなどは睡眠に数えない

    const night = dateOf(a.endDate);
    const source = a.sourceName ?? 'unknown';
    const startIso = toIso(a.startDate);
    const endIso = toIso(a.endDate);
    const minutes = minutesBetween(startIso, endIso);
    if (!Number.isFinite(minutes) || minutes < 0) return;

    const bySource = this.sleepByNight.get(night) ?? new Map<string, SleepBySource>();
    const s = bySource.get(source) ?? {
      asleepMinutes: 0,
      awakeMinutes: 0,
      stages: { deep: 0, core: 0, rem: 0 },
      start: null,
      end: null,
    };
    if (isAsleep) {
      s.asleepMinutes += minutes;
      const stage = STAGE_BY_VALUE[value];
      if (stage) s.stages[stage] += minutes;
    } else {
      s.awakeMinutes += minutes;
    }
    if (s.start === null || startIso < s.start) s.start = startIso;
    if (s.end === null || endIso > s.end) s.end = endIso;
    bySource.set(source, s);
    this.sleepByNight.set(night, bySource);
  }

  private addActivitySummary(a: Record<string, string>): void {
    const date = a.dateComponents;
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
    const kcal = Number(a.activeEnergyBurned);
    const exerciseMinutes = Number(a.appleExerciseTime);
    this.activity.set(date, {
      ...(Number.isFinite(kcal) && kcal > 0 ? { kcal: round1(kcal) } : {}),
      ...(Number.isFinite(exerciseMinutes) && exerciseMinutes > 0 ? { exerciseMinutes } : {}),
    });
  }

  private addWorkout(a: Record<string, string>): void {
    const minutes = Number(a.duration);
    if (!a.startDate || !a.workoutActivityType || !Number.isFinite(minutes)) return;
    const date = dateOf(a.startDate);
    const workout: Workout = {
      type: a.workoutActivityType.replace(/^HKWorkoutActivityType/, ''),
      minutes: round1(minutes),
    };
    const kcal = Number(a.totalEnergyBurned);
    if (Number.isFinite(kcal) && kcal > 0) workout.kcal = round1(kcal);
    const list = this.workouts.get(date) ?? [];
    list.push(workout);
    this.workouts.set(date, list);
  }

  finalize(): Map<string, DailyMetrics> {
    const days = new Map<string, DailyMetrics>();
    const day = (date: string): DailyMetrics => {
      const existing = days.get(date);
      if (existing) return existing;
      const created: DailyMetrics = { date };
      days.set(date, created);
      return created;
    };

    for (const [date, bySource] of this.stepsByDaySource) {
      day(date).steps = Math.round(Math.max(...bySource.values()));
    }
    for (const [date, { kcal, exerciseMinutes }] of this.activity) {
      if (kcal !== undefined) day(date).activeEnergyKcal = kcal;
      if (exerciseMinutes !== undefined) day(date).exerciseMinutes = exerciseMinutes;
    }
    for (const [key, map] of Object.entries(this.avgs) as [keyof typeof this.avgs, Map<string, Avg>][]) {
      for (const [date, { sum, count }] of map) {
        day(date)[key] = round1(sum / count);
      }
    }
    for (const [night, bySource] of this.sleepByNight) {
      const best = [...bySource.values()].reduce((a, b) => (b.asleepMinutes > a.asleepMinutes ? b : a));
      if (best.asleepMinutes <= 0) continue;
      const d = day(night);
      d.sleepTotalMinutes = Math.round(best.asleepMinutes);
      if (best.start) d.sleepStart = best.start;
      if (best.end) d.sleepEnd = best.end;
      const stages: SleepStages = {
        ...(best.stages.deep > 0 ? { deep: Math.round(best.stages.deep) } : {}),
        ...(best.stages.core > 0 ? { core: Math.round(best.stages.core) } : {}),
        ...(best.stages.rem > 0 ? { rem: Math.round(best.stages.rem) } : {}),
        ...(best.awakeMinutes > 0 ? { awake: Math.round(best.awakeMinutes) } : {}),
      };
      if (Object.keys(stages).length > 0) d.sleepStages = stages;
    }
    for (const [date, workouts] of this.workouts) {
      day(date).workouts = workouts;
    }
    return days;
  }
}

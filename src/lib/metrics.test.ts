import { describe, expect, it } from 'vitest';
import { createDb } from '@/db/client';
import { upsertDaily } from './ingest';
import { addDays, aggregateWeek, compareWeeks, loadWeeklySeries, weekStartOf } from './metrics';
import type { DailyMetrics } from './types';

describe('weekStartOf / addDays', () => {
  it('月曜始まりの週初めを返す', () => {
    expect(weekStartOf('2026-07-14')).toBe('2026-07-13'); // 火→月
    expect(weekStartOf('2026-07-13')).toBe('2026-07-13'); // 月→月
    expect(weekStartOf('2026-07-12')).toBe('2026-07-06'); // 日→前週月
  });

  it('addDays は月またぎも正しく計算する', () => {
    expect(addDays('2026-07-31', 1)).toBe('2026-08-01');
    expect(addDays('2026-07-01', -1)).toBe('2026-06-30');
  });
});

describe('aggregateWeek', () => {
  const days: DailyMetrics[] = [
    { date: '2026-07-13', steps: 8000, sleepTotalMinutes: 360, restingHeartRate: 60, workouts: [{ type: 'ラン', minutes: 30 }] },
    { date: '2026-07-14', steps: 10000, sleepTotalMinutes: 420, restingHeartRate: 58 },
    { date: '2026-07-15', steps: 6000 }, // 睡眠欠損の日
  ];

  it('平均・合計・件数を正しく計算する（欠損は分母から除外）', () => {
    const w = aggregateWeek('2026-07-13', days);
    expect(w.weekStart).toBe('2026-07-13');
    expect(w.daysWithData).toBe(3);
    expect(w.avgSteps).toBe(8000);
    expect(w.totalSteps).toBe(24000);
    expect(w.avgSleepMinutes).toBe(390); // (360+420)/2 欠損日は除外
    expect(w.avgRestingHeartRate).toBe(59);
    expect(w.workoutCount).toBe(1);
    expect(w.avgHrvMs).toBeNull();
  });

  it('データ0日の週はnull/0になる', () => {
    const w = aggregateWeek('2026-07-06', []);
    expect(w.daysWithData).toBe(0);
    expect(w.avgSteps).toBeNull();
    expect(w.workoutCount).toBe(0);
  });
});

describe('compareWeeks', () => {
  it('差分と方向を計算する', () => {
    const cur = aggregateWeek('2026-07-13', [{ date: '2026-07-13', steps: 9000, sleepTotalMinutes: 400 }]);
    const prev = aggregateWeek('2026-07-06', [{ date: '2026-07-06', steps: 8000, sleepTotalMinutes: 400 }]);
    const c = compareWeeks(cur, prev);
    expect(c.prevWeekStart).toBe('2026-07-06');
    expect(c.metrics.avgSteps).toEqual({ current: 9000, previous: 8000, diff: 1000, direction: 'up' });
    expect(c.metrics.avgSleepMinutes.direction).toBe('flat');
    expect(c.metrics.avgHrvMs.direction).toBeNull();
  });

  it('前週なしならすべてdiff null', () => {
    const cur = aggregateWeek('2026-07-13', [{ date: '2026-07-13', steps: 9000 }]);
    const c = compareWeeks(cur, null);
    expect(c.prevWeekStart).toBeNull();
    expect(c.metrics.avgSteps.diff).toBeNull();
  });
});

describe('loadWeeklySeries', () => {
  it('DBから週ごとに集計し、データ無し週も含めて返す', () => {
    const db = createDb(':memory:');
    const now = '2026-07-15T00:00:00Z';
    upsertDaily(db, { date: '2026-07-07', steps: 5000 }, '{}', now); // 先週(7/6週)
    upsertDaily(db, { date: '2026-07-14', steps: 9000 }, '{}', now); // 今週(7/13週)
    const series = loadWeeklySeries(db, '2026-07-13', 3);
    expect(series.map((w) => w.weekStart)).toEqual(['2026-06-29', '2026-07-06', '2026-07-13']);
    expect(series[0].daysWithData).toBe(0);
    expect(series[1].totalSteps).toBe(5000);
    expect(series[2].totalSteps).toBe(9000);
  });
});

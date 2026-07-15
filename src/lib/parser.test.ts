import { describe, expect, it } from 'vitest';
import { ParseError, parseExportJson } from './parser';

const valid = JSON.stringify({
  date: '2026-07-14',
  metrics: {
    steps: 8500,
    activeEnergyKcal: 450,
    exerciseMinutes: 32,
    restingHeartRate: 58,
    hrvMs: 45,
    respiratoryRate: 15.2,
    sleep: {
      start: '2026-07-13T23:45:00+09:00',
      end: '2026-07-14T06:30:00+09:00',
      totalMinutes: 380,
      stages: { deep: 50, core: 240, rem: 70, awake: 20 },
    },
    workouts: [{ type: 'ランニング', minutes: 30, kcal: 320 }],
  },
});

describe('parseExportJson', () => {
  it('正常なJSONをDailyMetricsに変換する', () => {
    const d = parseExportJson(valid);
    expect(d.date).toBe('2026-07-14');
    expect(d.steps).toBe(8500);
    expect(d.sleepTotalMinutes).toBe(380);
    expect(d.sleepStages).toEqual({ deep: 50, core: 240, rem: 70, awake: 20 });
    expect(d.workouts).toEqual([{ type: 'ランニング', minutes: 30, kcal: 320 }]);
  });

  it('metricsの各フィールドはoptional（dateだけで有効）', () => {
    const d = parseExportJson(JSON.stringify({ date: '2026-07-14' }));
    expect(d).toEqual({ date: '2026-07-14' });
  });

  it('数値でない値・不正なworkoutsは無視する', () => {
    const d = parseExportJson(
      JSON.stringify({ date: '2026-07-14', metrics: { steps: 'many', workouts: [{ type: 5 }] } }),
    );
    expect(d.steps).toBeUndefined();
    expect(d.workouts).toBeUndefined();
  });

  it('JSONでない入力はParseError', () => {
    expect(() => parseExportJson('not json')).toThrow(ParseError);
  });

  it('dateが無い/形式不正はParseError', () => {
    expect(() => parseExportJson(JSON.stringify({ metrics: {} }))).toThrow(ParseError);
    expect(() => parseExportJson(JSON.stringify({ date: '2026/07/14' }))).toThrow(ParseError);
  });
});

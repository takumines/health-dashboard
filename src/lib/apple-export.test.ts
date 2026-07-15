import { describe, expect, it } from 'vitest';
import { AppleExportAggregator, dailyToExportJson } from './apple-export';
import { parseExportJson } from './parser';
import type { DailyMetrics } from './types';

function aggregate(lines: string[]) {
  const agg = new AppleExportAggregator();
  for (const line of lines) agg.addLine(line);
  return agg.finalize();
}

describe('AppleExportAggregator', () => {
  it('歩数はソース別の日合計の最大値を採用する（二重計上防止）', () => {
    const days = aggregate([
      ' <Record type="HKQuantityTypeIdentifierStepCount" sourceName="iPhone" unit="count" startDate="2026-07-14 09:00:00 +0900" endDate="2026-07-14 09:10:00 +0900" value="4000"/>',
      ' <Record type="HKQuantityTypeIdentifierStepCount" sourceName="iPhone" unit="count" startDate="2026-07-14 12:00:00 +0900" endDate="2026-07-14 12:10:00 +0900" value="3000"/>',
      ' <Record type="HKQuantityTypeIdentifierStepCount" sourceName="Apple Watch" unit="count" startDate="2026-07-14 09:00:00 +0900" endDate="2026-07-14 09:10:00 +0900" value="6500"/>',
    ]);
    expect(days.get('2026-07-14')?.steps).toBe(7000);
  });

  it('ActivitySummaryから消費カロリーとエクササイズ時間を取る', () => {
    const days = aggregate([
      ' <ActivitySummary dateComponents="2026-07-14" activeEnergyBurned="453.2" activeEnergyBurnedUnit="kcal" appleExerciseTime="32" appleStandHours="10"/>',
    ]);
    const d = days.get('2026-07-14');
    expect(d?.activeEnergyKcal).toBe(453.2);
    expect(d?.exerciseMinutes).toBe(32);
  });

  it('心拍系は日平均を計算する', () => {
    const days = aggregate([
      ' <Record type="HKQuantityTypeIdentifierRestingHeartRate" sourceName="W" unit="count/min" startDate="2026-07-14 08:00:00 +0900" endDate="2026-07-14 08:00:00 +0900" value="58"/>',
      ' <Record type="HKQuantityTypeIdentifierHeartRateVariabilitySDNN" sourceName="W" unit="ms" startDate="2026-07-14 08:00:00 +0900" endDate="2026-07-14 08:01:00 +0900" value="40"/>',
      ' <Record type="HKQuantityTypeIdentifierHeartRateVariabilitySDNN" sourceName="W" unit="ms" startDate="2026-07-14 12:00:00 +0900" endDate="2026-07-14 12:01:00 +0900" value="50"/>',
      ' <Record type="HKQuantityTypeIdentifierRespiratoryRate" sourceName="W" unit="count/min" startDate="2026-07-14 03:00:00 +0900" endDate="2026-07-14 03:01:00 +0900" value="15.5"/>',
    ]);
    const d = days.get('2026-07-14');
    expect(d?.restingHeartRate).toBe(58);
    expect(d?.hrvMs).toBe(45);
    expect(d?.respiratoryRate).toBe(15.5);
  });

  it('睡眠は起床日の日付に紐づけ、Asleep系のみ合計しステージ内訳を出す', () => {
    const days = aggregate([
      ' <Record type="HKCategoryTypeIdentifierSleepAnalysis" sourceName="Watch" startDate="2026-07-13 23:30:00 +0900" endDate="2026-07-14 01:30:00 +0900" value="HKCategoryValueSleepAnalysisAsleepCore"/>',
      ' <Record type="HKCategoryTypeIdentifierSleepAnalysis" sourceName="Watch" startDate="2026-07-14 01:30:00 +0900" endDate="2026-07-14 02:20:00 +0900" value="HKCategoryValueSleepAnalysisAsleepDeep"/>',
      ' <Record type="HKCategoryTypeIdentifierSleepAnalysis" sourceName="Watch" startDate="2026-07-14 02:20:00 +0900" endDate="2026-07-14 02:30:00 +0900" value="HKCategoryValueSleepAnalysisAwake"/>',
      ' <Record type="HKCategoryTypeIdentifierSleepAnalysis" sourceName="Watch" startDate="2026-07-14 02:30:00 +0900" endDate="2026-07-14 03:30:00 +0900" value="HKCategoryValueSleepAnalysisAsleepREM"/>',
    ]);
    const d = days.get('2026-07-14');
    expect(d?.sleepTotalMinutes).toBe(230); // core120 + deep50 + rem60（覚醒10分は除外）
    expect(d?.sleepStages).toEqual({ deep: 50, core: 120, rem: 60, awake: 10 });
    expect(d?.sleepStart).toBe('2026-07-13T23:30:00+09:00');
    expect(d?.sleepEnd).toBe('2026-07-14T03:30:00+09:00');
  });

  it('睡眠は同じ夜に複数ソースがあれば就寝時間が最長のソースだけ使う', () => {
    const days = aggregate([
      ' <Record type="HKCategoryTypeIdentifierSleepAnalysis" sourceName="AppA" startDate="2026-07-14 00:00:00 +0900" endDate="2026-07-14 01:00:00 +0900" value="HKCategoryValueSleepAnalysisAsleepUnspecified"/>',
      ' <Record type="HKCategoryTypeIdentifierSleepAnalysis" sourceName="Watch" startDate="2026-07-13 23:00:00 +0900" endDate="2026-07-14 06:00:00 +0900" value="HKCategoryValueSleepAnalysisAsleepCore"/>',
    ]);
    expect(days.get('2026-07-14')?.sleepTotalMinutes).toBe(420);
  });

  it('InBedのみの夜は睡眠データとして扱わない', () => {
    const days = aggregate([
      ' <Record type="HKCategoryTypeIdentifierSleepAnalysis" sourceName="時計" startDate="2026-07-13 23:00:00 +0900" endDate="2026-07-14 07:00:00 +0900" value="HKCategoryValueSleepAnalysisInBed"/>',
    ]);
    expect(days.get('2026-07-14')?.sleepTotalMinutes).toBeUndefined();
  });

  it('ワークアウトを日付に紐づける', () => {
    const days = aggregate([
      ' <Workout workoutActivityType="HKWorkoutActivityTypeRunning" duration="30.5" durationUnit="min" totalEnergyBurned="320.4" totalEnergyBurnedUnit="kcal" sourceName="W" startDate="2026-07-14 20:00:00 +0900" endDate="2026-07-14 20:30:30 +0900">',
    ]);
    expect(days.get('2026-07-14')?.workouts).toEqual([{ type: 'Running', minutes: 30.5, kcal: 320.4 }]);
  });

  it('dailyToExportJsonは取り込みJSON契約に変換でき、parserでラウンドトリップする', () => {
    const daily: DailyMetrics = {
      date: '2026-07-14',
      steps: 8500,
      activeEnergyKcal: 450.5,
      exerciseMinutes: 32,
      restingHeartRate: 58,
      hrvMs: 45.2,
      respiratoryRate: 15.2,
      sleepStart: '2026-07-13T23:45:00+09:00',
      sleepEnd: '2026-07-14T06:30:00+09:00',
      sleepTotalMinutes: 380,
      sleepStages: { deep: 50, core: 240, rem: 70, awake: 20 },
      workouts: [{ type: 'Running', minutes: 30, kcal: 320 }],
    };
    const roundTripped = parseExportJson(JSON.stringify(dailyToExportJson(daily)));
    expect(roundTripped).toEqual(daily);
  });

  it('dailyToExportJsonは睡眠なしの日でsleepキーを出さない', () => {
    expect(dailyToExportJson({ date: '2026-07-14', steps: 100 }).metrics).toEqual({ steps: 100 });
  });

  it('関係ないレコードとDTD行は無視する', () => {
    const days = aggregate([
      '<!ATTLIST Record',
      ' <Record type="HKQuantityTypeIdentifierWalkingSpeed" sourceName="P" unit="km/hr" startDate="2026-07-14 09:00:00 +0900" endDate="2026-07-14 09:10:00 +0900" value="4.5"/>',
    ]);
    expect(days.size).toBe(0);
  });
});

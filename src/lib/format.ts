import type { MetricKey } from './metrics';

export function formatMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return h === 0 ? `${m}分` : `${h}時間${m}分`;
}

const int = (v: number) => `${Math.round(v).toLocaleString()}`;

export const METRIC_LABELS: Record<MetricKey, { label: string; format: (v: number) => string }> = {
  avgSleepMinutes: { label: '平均睡眠時間', format: formatMinutes },
  avgRestingHeartRate: { label: '安静時心拍（平均）', format: (v) => `${v} bpm` },
  avgHrvMs: { label: 'HRV（平均）', format: (v) => `${v} ms` },
  avgRespiratoryRate: { label: '呼吸数（平均）', format: (v) => `${v} 回/分` },
  avgSteps: { label: '歩数（日平均）', format: (v) => `${int(v)} 歩` },
  totalExerciseMinutes: { label: 'エクササイズ（週合計）', format: formatMinutes },
  totalActiveEnergyKcal: { label: '消費エネルギー（週合計）', format: (v) => `${int(v)} kcal` },
  workoutCount: { label: 'ワークアウト回数', format: (v) => `${v} 回` },
};

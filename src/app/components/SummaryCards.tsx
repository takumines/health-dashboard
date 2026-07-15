import { METRIC_LABELS } from '@/lib/format';
import { METRIC_KEYS, type MetricKey, type WeeklyComparison } from '@/lib/metrics';

const ARROW = { up: '↑', down: '↓', flat: '→' } as const;

const CUMULATIVE_KEYS: ReadonlySet<MetricKey> = new Set(['totalExerciseMinutes', 'totalActiveEnergyKcal', 'workoutCount']);

// メトリクスの所属領域ごとのアクセントカラー（globals.cssのCSS変数と対応）
const ACCENT: Record<MetricKey, string> = {
  avgSleepMinutes: 'var(--c-sleep)',
  avgRestingHeartRate: 'var(--c-heart)',
  avgHrvMs: 'var(--c-hrv)',
  avgRespiratoryRate: 'var(--c-hrv)',
  avgSteps: 'var(--c-activity)',
  totalExerciseMinutes: 'var(--c-activity)',
  totalActiveEnergyKcal: 'var(--c-activity)',
  workoutCount: 'var(--c-activity)',
};

export function SummaryCards({
  comparison,
  title,
  inProgress = false,
}: {
  comparison: WeeklyComparison;
  title: string;
  inProgress?: boolean;
}) {
  return (
    <section>
      <h2>{title}</h2>
      <div className="cards">
        {METRIC_KEYS.map((key) => {
          const { label, format } = METRIC_LABELS[key];
          const m = comparison.metrics[key];
          const suppressDiff = inProgress && CUMULATIVE_KEYS.has(key);
          return (
            <div className="card" key={key}>
              <div className="card-label">
                <span className="dot" style={{ background: ACCENT[key] }} />
                {label}
              </div>
              {m.current === null ? (
                <div className="card-value empty">データなし</div>
              ) : (
                <div className="card-value">{format(m.current)}</div>
              )}
              <div className="card-diff">
                {suppressDiff
                  ? '集計中'
                  : m.diff === null || m.direction === null
                    ? '前週データなし'
                    : `${ARROW[m.direction]} 前週比 ${m.diff > 0 ? '+' : ''}${format(Math.abs(m.diff)).replace(/^/, m.diff < 0 ? '-' : '')}`}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

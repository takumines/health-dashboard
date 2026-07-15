import { METRIC_LABELS } from '@/lib/format';
import { METRIC_KEYS, type WeeklyComparison } from '@/lib/metrics';

const ARROW = { up: '↑', down: '↓', flat: '→' } as const;

export function SummaryCards({ comparison, title }: { comparison: WeeklyComparison; title: string }) {
  return (
    <section>
      <h2>{title}</h2>
      <div className="cards">
        {METRIC_KEYS.map((key) => {
          const { label, format } = METRIC_LABELS[key];
          const m = comparison.metrics[key];
          return (
            <div className="card" key={key}>
              <div className="card-label">{label}</div>
              <div className="card-value">{m.current === null ? 'データなし' : format(m.current)}</div>
              <div className="card-diff">
                {m.diff === null || m.direction === null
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

import type { InsightResult } from '@/lib/insights';
import { RegenerateButton } from './RegenerateButton';

export function InsightPanel({ result, weekStart }: { result: InsightResult; weekStart: string }) {
  return (
    <section className="insight">
      <h2>先週のふりかえりと提案</h2>
      {result.error && <p className="error">{result.error}</p>}
      {result.insight ? (
        <>
          <p className="insight-summary">{result.insight.summary}</p>
          {result.insight.keepDoing.length > 0 && (
            <>
              <h3>続けるとよいこと</h3>
              <ul>
                {result.insight.keepDoing.map((s) => (
                  <li key={s}>
                    <span className="li-mark keep">✓</span>
                    {s}
                  </li>
                ))}
              </ul>
            </>
          )}
          {result.insight.stopDoing.length > 0 && (
            <>
              <h3>やめる・変えるとよいこと</h3>
              <ul>
                {result.insight.stopDoing.map((s) => (
                  <li key={s}>
                    <span className="li-mark stop">−</span>
                    {s}
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      ) : (
        !result.error && <p className="insight-summary">まだ提案がありません。</p>
      )}
      <RegenerateButton weekStart={weekStart} />
      <p className="disclaimer">
        ※ この内容はAIによる一般的な生活習慣レベルの提案であり、医学的診断・治療の助言ではありません。
      </p>
    </section>
  );
}

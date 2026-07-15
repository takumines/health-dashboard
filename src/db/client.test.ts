import { describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { createDb } from './client';
import { dailyMetrics, ingestedFiles, weeklyInsights } from './schema';

describe('createDb', () => {
  it('daily_metrics に insert/select できる', () => {
    const db = createDb(':memory:');
    db.insert(dailyMetrics)
      .values({ date: '2026-07-14', steps: 100, rawJson: '{}', ingestedAt: '2026-07-15T00:00:00Z' })
      .run();
    const row = db.select().from(dailyMetrics).where(eq(dailyMetrics.date, '2026-07-14')).get();
    expect(row?.steps).toBe(100);
  });

  it('ingested_files / weekly_insights も作成される', () => {
    const db = createDb(':memory:');
    db.insert(ingestedFiles)
      .values({ filename: 'a.json', status: 'ok', ingestedAt: '2026-07-15T00:00:00Z' })
      .run();
    db.insert(weeklyInsights)
      .values({
        weekStart: '2026-07-06',
        summary: 'テスト',
        keepDoingJson: '[]',
        stopDoingJson: '[]',
        model: 'test',
        generatedAt: '2026-07-15T00:00:00Z',
      })
      .run();
    expect(db.select().from(ingestedFiles).all()).toHaveLength(1);
    expect(db.select().from(weeklyInsights).all()).toHaveLength(1);
  });
});

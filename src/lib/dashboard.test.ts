import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDb, type Db } from '@/db/client';
import { upsertDaily } from './ingest';
import { addDays, weekStartOf } from './metrics';
import { todayJst } from './config';
import { loadDashboardData, regenerateInsight } from './dashboard';
import type { GenerateFn } from './insights';

let dir: string;
let db: Db;

const fakeGenerate: GenerateFn = vi.fn(async () => ({
  payload: { summary: 'まとめ', keepDoing: ['継続'], stopDoing: [] },
  model: 'fake-model',
}));

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dash-test-'));
  process.env.HEALTH_EXPORT_DIR = dir;
  process.env.ANTHROPIC_API_KEY = 'test-key';
  db = createDb(':memory:');
});

afterEach(() => {
  fs.rmSync(dir, { recursive: true, force: true });
  delete process.env.HEALTH_EXPORT_DIR;
  delete process.env.ANTHROPIC_API_KEY;
});

describe('loadDashboardData', () => {
  it('取り込み→今週/先週の比較→インサイトまで組み立てる', async () => {
    const thisWeek = weekStartOf(todayJst());
    const lastWeek = addDays(thisWeek, -7);
    fs.writeFileSync(
      path.join(dir, 'today.json'),
      JSON.stringify({ date: thisWeek, metrics: { steps: 9000 } }),
    );
    upsertDaily(db, { date: lastWeek, steps: 8000 }, '{}', '2026-07-15T00:00:00Z');

    const data = await loadDashboardData(db, { generate: fakeGenerate });
    expect(data.ingest.imported).toBe(1);
    expect(data.currentWeek.weekStart).toBe(thisWeek);
    expect(data.currentWeek.metrics.avgSteps.current).toBe(9000);
    expect(data.currentWeek.metrics.avgSteps.previous).toBe(8000);
    expect(data.lastWeek.weekStart).toBe(lastWeek);
    expect(data.trend).toHaveLength(12);
    expect(data.insight.insight?.weekStart ?? null).toBe(lastWeek);
    expect(data.failedFileCount).toBe(0);
    expect(data.lastIngestedAt).not.toBeNull();
  });
});

describe('regenerateInsight', () => {
  it('指定週のインサイトを強制再生成する', async () => {
    const gen = vi.fn(async () => ({
      payload: { summary: '新しいまとめ', keepDoing: [], stopDoing: [] },
      model: 'fake-model',
    }));
    upsertDaily(db, { date: '2026-07-06', steps: 8000 }, '{}', '2026-07-15T00:00:00Z');
    await regenerateInsight(db, '2026-07-06', { generate: gen });
    const again = await regenerateInsight(db, '2026-07-06', { generate: gen });
    expect(gen).toHaveBeenCalledTimes(2);
    expect(again.insight?.summary).toBe('新しいまとめ');
  });
});

import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDb } from '@/db/client';
import { aggregateWeek, compareWeeks } from './metrics';
import { buildInsightPrompt, getOrGenerateInsight, parseInsightPayload, type GenerateFn } from './insights';

const cur = aggregateWeek('2026-07-06', [{ date: '2026-07-06', steps: 9000, sleepTotalMinutes: 400 }]);
const prev = aggregateWeek('2026-06-29', [{ date: '2026-06-29', steps: 8000, sleepTotalMinutes: 380 }]);
const comparison = compareWeeks(cur, prev);
const trend = [prev, cur];

afterEach(() => {
  delete process.env.ANTHROPIC_API_KEY;
});

describe('buildInsightPrompt', () => {
  it('比較データとトレンドを含み、医学的助言の禁止を指示する', () => {
    const prompt = buildInsightPrompt(comparison, trend);
    expect(prompt).toContain('"weekStart": "2026-07-06"');
    expect(prompt).toContain('医学的な診断');
    expect(prompt).toContain('record_insight');
  });
});

describe('parseInsightPayload', () => {
  it('正しい形状ならInsightPayloadを返す', () => {
    const payload = parseInsightPayload({ summary: 'まとめ', keepDoing: ['散歩'], stopDoing: [] });
    expect(payload).toEqual({ summary: 'まとめ', keepDoing: ['散歩'], stopDoing: [] });
  });

  it('summaryが無い/空ならthrow', () => {
    expect(() => parseInsightPayload({ keepDoing: [], stopDoing: [] })).toThrow();
    expect(() => parseInsightPayload({ summary: '', keepDoing: [], stopDoing: [] })).toThrow();
  });

  it('keepDoing/stopDoingが配列でない・非文字列要素を含むならthrow', () => {
    expect(() => parseInsightPayload({ summary: 'a', keepDoing: 'x', stopDoing: [] })).toThrow();
    expect(() => parseInsightPayload({ summary: 'a', keepDoing: [1], stopDoing: [] })).toThrow();
  });
});

describe('getOrGenerateInsight', () => {
  const fakeGenerate: GenerateFn = vi.fn(async () => ({
    payload: { summary: '良い週でした', keepDoing: ['散歩'], stopDoing: [] },
    model: 'fake-model',
  }));

  it('生成してDBにキャッシュし、2回目はAPIを呼ばない', async () => {
    process.env.ANTHROPIC_API_KEY = 'test-key';
    const db = createDb(':memory:');
    const first = await getOrGenerateInsight(db, '2026-07-06', comparison, trend, { generate: fakeGenerate });
    expect(first.insight?.summary).toBe('良い週でした');
    expect(first.error).toBeNull();
    const second = await getOrGenerateInsight(db, '2026-07-06', comparison, trend, { generate: fakeGenerate });
    expect(second.insight?.summary).toBe('良い週でした');
    expect(fakeGenerate).toHaveBeenCalledTimes(1);
  });

  it('force指定でキャッシュがあっても再生成する', async () => {
    process.env.ANTHROPIC_API_KEY = 'test-key';
    const db = createDb(':memory:');
    const gen = vi.fn(async () => ({
      payload: { summary: '再生成', keepDoing: [], stopDoing: [] },
      model: 'fake-model',
    }));
    await getOrGenerateInsight(db, '2026-07-06', comparison, trend, { generate: gen });
    const result = await getOrGenerateInsight(db, '2026-07-06', comparison, trend, { force: true, generate: gen });
    expect(gen).toHaveBeenCalledTimes(2);
    expect(result.insight?.summary).toBe('再生成');
  });

  it('APIキー未設定ならエラーメッセージ付きでnullを返す（生成関数を呼ばない）', async () => {
    const db = createDb(':memory:');
    const gen = vi.fn();
    const result = await getOrGenerateInsight(db, '2026-07-06', comparison, trend, { generate: gen as unknown as GenerateFn });
    expect(result.insight).toBeNull();
    expect(result.error).toContain('ANTHROPIC_API_KEY');
    expect(gen).not.toHaveBeenCalled();
  });

  it('生成が失敗したらエラーメッセージ付きでnullを返す（throwしない）', async () => {
    process.env.ANTHROPIC_API_KEY = 'test-key';
    const db = createDb(':memory:');
    const gen: GenerateFn = async () => {
      throw new Error('api down');
    };
    const result = await getOrGenerateInsight(db, '2026-07-06', comparison, trend, { generate: gen });
    expect(result.insight).toBeNull();
    expect(result.error).toContain('api down');
  });
});

import Anthropic from '@anthropic-ai/sdk';
import { eq } from 'drizzle-orm';
import { type Db } from '@/db/client';
import { weeklyInsights } from '@/db/schema';
import type { WeeklyComparison, WeeklyMetrics } from './metrics';

export type InsightPayload = { summary: string; keepDoing: string[]; stopDoing: string[] };
export type Insight = InsightPayload & { weekStart: string; model: string; generatedAt: string };
export type InsightResult = { insight: Insight | null; error: string | null };
export type GenerateFn = (prompt: string) => Promise<{ payload: InsightPayload; model: string }>;

export function buildInsightPrompt(comparison: WeeklyComparison, trend: WeeklyMetrics[]): string {
  return [
    'あなたは個人の健康データを分析するウェルネスアシスタントです。',
    '以下はApple Watchで記録した週次の健康データです。対象週と前週の比較、直近数週間のトレンドを含みます。',
    '単位: 睡眠・エクササイズは分、歩数は歩、心拍はbpm、HRVはms、エネルギーはkcal。',
    '医学的な診断・治療の助言は行わず、一般的な生活習慣レベルの提案にとどめてください。',
    '数値はすべて計算済みです。再計算せず、与えられた値だけを根拠にしてください。',
    '',
    '## 対象週と前週の比較',
    JSON.stringify(comparison, null, 2),
    '',
    '## 直近のトレンド（週次、古い順）',
    JSON.stringify(trend, null, 2),
    '',
    'record_insight ツールで次を記録してください:',
    '- summary: 前週と比べた体の変化のわかりやすい日本語サマリー（3〜5文）',
    '- keepDoing: 続けるとよい行動（1〜3件、具体的に）',
    '- stopDoing: やめる・変えるとよい行動（0〜3件、具体的に）',
  ].join('\n');
}

const INSIGHT_TOOL = {
  name: 'record_insight',
  description: '週次の健康データ分析結果を記録する',
  input_schema: {
    type: 'object' as const,
    properties: {
      summary: { type: 'string' as const, description: '前週比の日本語サマリー（3〜5文）' },
      keepDoing: { type: 'array' as const, items: { type: 'string' as const }, description: '続けるとよい行動' },
      stopDoing: { type: 'array' as const, items: { type: 'string' as const }, description: 'やめる・変えるとよい行動' },
    },
    required: ['summary', 'keepDoing', 'stopDoing'],
  },
};

export function parseInsightPayload(input: unknown): InsightPayload {
  if (typeof input !== 'object' || input === null) {
    throw new Error('モデル応答の形式が不正です: オブジェクトではありません');
  }
  const obj = input as Record<string, unknown>;

  if (typeof obj.summary !== 'string' || obj.summary.length === 0) {
    throw new Error('モデル応答の形式が不正です: summaryが空または文字列ではありません');
  }

  const isStringArray = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string');

  if (!isStringArray(obj.keepDoing)) {
    throw new Error('モデル応答の形式が不正です: keepDoingが文字列配列ではありません');
  }
  if (!isStringArray(obj.stopDoing)) {
    throw new Error('モデル応答の形式が不正です: stopDoingが文字列配列ではありません');
  }

  return { summary: obj.summary, keepDoing: obj.keepDoing, stopDoing: obj.stopDoing };
}

export const callClaude: GenerateFn = async (prompt) => {
  const model = process.env.INSIGHT_MODEL ?? 'claude-sonnet-5';
  const client = new Anthropic();
  const res = await client.messages.create({
    model,
    max_tokens: 4096,
    tools: [INSIGHT_TOOL],
    tool_choice: { type: 'tool', name: 'record_insight' },
    messages: [{ role: 'user', content: prompt }],
  });
  const block = res.content.find((b) => b.type === 'tool_use');
  if (!block || block.type !== 'tool_use') throw new Error('モデルからtool_use応答が得られませんでした');
  return { payload: parseInsightPayload(block.input), model };
};

type InsightRow = typeof weeklyInsights.$inferSelect;

function rowToInsight(row: InsightRow): Insight {
  return {
    weekStart: row.weekStart,
    summary: row.summary,
    keepDoing: JSON.parse(row.keepDoingJson) as string[],
    stopDoing: JSON.parse(row.stopDoingJson) as string[],
    model: row.model,
    generatedAt: row.generatedAt,
  };
}

export async function getOrGenerateInsight(
  db: Db,
  weekStart: string,
  comparison: WeeklyComparison,
  trend: WeeklyMetrics[],
  opts: { force?: boolean; generate?: GenerateFn } = {},
): Promise<InsightResult> {
  const { force = false, generate = callClaude } = opts;

  if (!force) {
    const cached = db.select().from(weeklyInsights).where(eq(weeklyInsights.weekStart, weekStart)).get();
    if (cached) return { insight: rowToInsight(cached), error: null };
  }

  if (!process.env.ANTHROPIC_API_KEY) {
    return { insight: null, error: 'ANTHROPIC_API_KEY が未設定のため提案は生成されません' };
  }

  try {
    const { payload, model } = await generate(buildInsightPrompt(comparison, trend));
    const generatedAt = new Date().toISOString();
    const row = {
      weekStart,
      summary: payload.summary,
      keepDoingJson: JSON.stringify(payload.keepDoing),
      stopDoingJson: JSON.stringify(payload.stopDoing),
      model,
      generatedAt,
    };
    db.insert(weeklyInsights)
      .values(row)
      .onConflictDoUpdate({ target: weeklyInsights.weekStart, set: row })
      .run();
    return { insight: { weekStart, ...payload, model, generatedAt }, error: null };
  } catch (err) {
    return { insight: null, error: `提案の生成に失敗しました: ${err instanceof Error ? err.message : String(err)}` };
  }
}

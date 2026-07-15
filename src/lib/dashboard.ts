import { desc, eq, sql } from 'drizzle-orm';
import { type Db } from '@/db/client';
import { ingestedFiles } from '@/db/schema';
import { getExportDir, todayJst } from './config';
import { runIngest, type IngestResult } from './ingest';
import { compareWeeks, loadWeeklySeries, weekStartOf, type WeeklyComparison, type WeeklyMetrics } from './metrics';
import { getOrGenerateInsight, type GenerateFn, type InsightResult } from './insights';

export type DashboardData = {
  ingest: IngestResult;
  currentWeek: WeeklyComparison;
  lastWeek: WeeklyComparison;
  trend: WeeklyMetrics[];
  insight: InsightResult;
  lastIngestedAt: string | null;
  failedFileCount: number;
};

const TREND_WEEKS = 12;

export async function loadDashboardData(db: Db, opts: { generate?: GenerateFn } = {}): Promise<DashboardData> {
  const ingest = await runIngest(db, getExportDir());

  const thisWeekStart = weekStartOf(todayJst());
  const trend = loadWeeklySeries(db, thisWeekStart, TREND_WEEKS);
  const [prevPrev, prev, cur] = trend.slice(-3);
  const currentWeek = compareWeeks(cur, prev);
  const lastWeek = compareWeeks(prev, prevPrev);

  // インサイトは確定済みの「先週」を対象にする（今週は途中経過のためキャッシュに向かない）
  const insight = await getOrGenerateInsight(db, prev.weekStart, lastWeek, trend.slice(0, -1).slice(-4), opts);

  const latest = db
    .select({ ingestedAt: ingestedFiles.ingestedAt })
    .from(ingestedFiles)
    .where(eq(ingestedFiles.status, 'ok'))
    .orderBy(desc(ingestedFiles.ingestedAt))
    .limit(1)
    .get();
  const failed = db
    .select({ count: sql<number>`count(*)` })
    .from(ingestedFiles)
    .where(eq(ingestedFiles.status, 'error'))
    .get();

  return {
    ingest,
    currentWeek,
    lastWeek,
    trend,
    insight,
    lastIngestedAt: latest?.ingestedAt ?? null,
    failedFileCount: failed?.count ?? 0,
  };
}

export async function regenerateInsight(
  db: Db,
  weekStart: string,
  opts: { generate?: GenerateFn } = {},
): Promise<InsightResult> {
  const series = loadWeeklySeries(db, weekStart, 5);
  const comparison = compareWeeks(series[series.length - 1], series[series.length - 2] ?? null);
  return getOrGenerateInsight(db, weekStart, comparison, series.slice(-4), { ...opts, force: true });
}

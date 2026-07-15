import { getDb } from '@/db/client';
import { loadDashboardData } from '@/lib/dashboard';
import { InsightPanel } from './components/InsightPanel';
import { SummaryCards } from './components/SummaryCards';
import { SyncStatus } from './components/SyncStatus';
import { TrendChart } from './components/TrendChart';

export const dynamic = 'force-dynamic';

export default async function Page() {
  const data = await loadDashboardData(getDb());
  return (
    <main>
      <h1>ヘルスダッシュボード</h1>
      <SyncStatus data={data} />
      <SummaryCards comparison={data.currentWeek} title="今週（途中経過） vs 先週" inProgress />
      <InsightPanel result={data.insight} weekStart={data.lastWeek.weekStart} />
      <SummaryCards comparison={data.lastWeek} title="先週 vs 先々週" />
      <TrendChart trend={data.trend} />
    </main>
  );
}

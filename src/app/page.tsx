import { getDb } from '@/db/client';
import { todayJst } from '@/lib/config';
import { loadDashboardData } from '@/lib/dashboard';
import { InsightPanel } from './components/InsightPanel';
import { SummaryCards } from './components/SummaryCards';
import { SyncStatus } from './components/SyncStatus';
import { TrendChart } from './components/TrendChart';

export const dynamic = 'force-dynamic';

export default async function Page() {
  const data = await loadDashboardData(getDb());
  const [y, m, d] = todayJst().split('-');
  return (
    <main>
      <header className="page-header">
        <h1>ヘルスダッシュボード</h1>
        <p className="page-date">{`${y}年${Number(m)}月${Number(d)}日`}</p>
      </header>
      <SyncStatus data={data} />
      <SummaryCards comparison={data.currentWeek} title="今週（途中経過） vs 先週" inProgress />
      <InsightPanel result={data.insight} weekStart={data.lastWeek.weekStart} />
      <SummaryCards comparison={data.lastWeek} title="先週 vs 先々週" />
      <TrendChart trend={data.trend} />
    </main>
  );
}

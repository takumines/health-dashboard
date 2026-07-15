import type { DashboardData } from '@/lib/dashboard';

export function SyncStatus({ data }: { data: DashboardData }) {
  return (
    <section className="sync">
      <span>
        最終取り込み: {data.lastIngestedAt ? new Date(data.lastIngestedAt).toLocaleString('ja-JP') : 'なし'}
        （今回 {data.ingest.imported} 件取り込み）
      </span>
      {data.failedFileCount > 0 && <span className="error">取り込み失敗: {data.failedFileCount} 件</span>}
      {data.ingest.failures.map((f) => (
        <span className="error" key={f.file}>
          {f.file}: {f.message}
        </span>
      ))}
    </section>
  );
}

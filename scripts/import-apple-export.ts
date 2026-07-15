// ヘルスケアアプリの手動エクスポート(export.xml)を日次JSONに変換してエクスポートフォルダに書き出す。
// 使い方: npm run import:apple -- <export.xmlのパス> [--out 出力先DIR] [--since YYYY-MM-DD]
//   出力先の既定はアプリの取り込みフォルダ（HEALTH_EXPORT_DIR、未設定ならiCloud DriveのHealthExport）。
//   書き出し後、ダッシュボードを開く（または POST /api/sync）と取り込まれる。
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { AppleExportAggregator, dailyToExportJson } from '../src/lib/apple-export';
import { getExportDir } from '../src/lib/config';
import { loadDotEnv } from '../src/lib/env';

async function main() {
  loadDotEnv();
  const args = process.argv.slice(2);
  const positional = args.filter((a) => !a.startsWith('--'));
  const opt = (name: string): string | undefined => {
    const i = args.indexOf(`--${name}`);
    return i >= 0 ? args[i + 1] : undefined;
  };

  const xmlPath = positional[0];
  if (!xmlPath || !fs.existsSync(xmlPath)) {
    console.error('使い方: npm run import:apple -- <export.xmlのパス> [--out DIR] [--since YYYY-MM-DD]');
    process.exit(1);
  }
  const outDir = opt('out') ?? getExportDir();
  const since = opt('since');
  if (since && !/^\d{4}-\d{2}-\d{2}$/.test(since)) {
    console.error('--since は YYYY-MM-DD 形式で指定してください');
    process.exit(1);
  }

  const agg = new AppleExportAggregator();
  const rl = readline.createInterface({
    input: fs.createReadStream(xmlPath, 'utf8'),
    crlfDelay: Infinity,
  });
  let lines = 0;
  for await (const line of rl) {
    agg.addLine(line);
    lines++;
  }

  const days = agg.finalize();
  fs.mkdirSync(outDir, { recursive: true });
  let written = 0;
  for (const [date, daily] of [...days.entries()].sort()) {
    if (since && date < since) continue;
    fs.writeFileSync(path.join(outDir, `${date}.json`), JSON.stringify(dailyToExportJson(daily), null, 2));
    written++;
  }
  console.log(`読み込み ${lines.toLocaleString()} 行 → ${days.size} 日分を集計、${written} ファイルを ${outDir} に書き出しました`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

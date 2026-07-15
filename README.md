# health-dashboard

Apple Watchのヘルスケアデータ（睡眠・心拍・活動）を週次で振り返る自分専用ダッシュボード。
iOSショートカットが書き出すJSONをiCloud Drive経由で取り込み、前週比サマリーとClaude APIによる行動提案を表示する。

## セットアップ

```bash
mise install
npm install
cp .env.example .env  # 環境変数を設定
```

環境変数（`.env` で管理。Next.js本体もスクリプトも自動で読み込む）:

| 変数 | 必須 | 説明 |
|------|------|------|
| `ANTHROPIC_API_KEY` | 任意 | 未設定なら提案なしの数値表示のみ |
| `HEALTH_EXPORT_DIR` | 任意 | 既定: `~/Library/Mobile Documents/com~apple~CloudDocs/HealthExport` |
| `DB_PATH` | 任意 | 既定: `./data/health.db` |
| `INSIGHT_MODEL` | 任意 | 既定: `claude-sonnet-5` |

iPhone側の設定は [docs/shortcut-setup.md](docs/shortcut-setup.md) を参照。

## 使い方

```bash
npm run dev   # http://localhost:3000
npm test      # ユニットテスト
npm run seed  # デモデータ生成（HEALTH_EXPORT_DIR=demo-export DB_PATH=./data/demo.db npm run dev で確認）
```

ページを開くたびにエクスポートフォルダを自動スキャンして新規ファイルを取り込む。

## 過去データの一括取り込み

ヘルスケアアプリの「すべてのヘルスケアデータを書き出す」で得た `export.xml` を日次JSONに変換してエクスポートフォルダに書き出せる。

```bash
npm run import:apple -- ~/Downloads/apple_health_export/export.xml
# オプション: --out 出力先DIR（既定はHEALTH_EXPORT_DIR） --since YYYY-MM-DD（指定日以降のみ）
```

- 歩数はiPhone/Watchの二重計上を避けるため、ソース別日合計の最大値を採用
- 消費カロリー・エクササイズ時間はApple集計済みのActivitySummaryを使用
- 睡眠は起床日に紐づけ、夜ごとに就寝時間が最長のソースのみ採用（InBedは除外）

## ドキュメント

- 仕様: `docs/superpowers/specs/2026-07-15-health-dashboard-design.md`
- ショートカット構築: `docs/shortcut-setup.md`

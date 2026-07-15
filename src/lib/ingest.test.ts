import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDb, type Db } from '@/db/client';
import { dailyMetrics, ingestedFiles } from '@/db/schema';
import { runIngest } from './ingest';

let dir: string;
let db: Db;

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ingest-test-'));
  db = createDb(':memory:');
});

afterEach(() => {
  fs.rmSync(dir, { recursive: true, force: true });
});

function writeFile(name: string, content: string) {
  fs.writeFileSync(path.join(dir, name), content);
}

describe('runIngest', () => {
  it('新規JSONを取り込みdaily_metricsにupsertする', async () => {
    writeFile('2026-07-14.json', JSON.stringify({ date: '2026-07-14', metrics: { steps: 100 } }));
    const result = await runIngest(db, dir);
    expect(result).toEqual({ imported: 1, skipped: 0, failures: [] });
    const rows = db.select().from(dailyMetrics).all();
    expect(rows).toHaveLength(1);
    expect(rows[0].steps).toBe(100);
  });

  it('取り込み済みファイルはスキップし、同じ日付の再取り込みは上書きする', async () => {
    writeFile('2026-07-14.json', JSON.stringify({ date: '2026-07-14', metrics: { steps: 100 } }));
    await runIngest(db, dir);
    // 同名ファイルはスキップ
    const second = await runIngest(db, dir);
    expect(second).toEqual({ imported: 0, skipped: 1, failures: [] });
    // 別ファイル名で同じdateなら上書き
    writeFile('2026-07-14-fix.json', JSON.stringify({ date: '2026-07-14', metrics: { steps: 200 } }));
    await runIngest(db, dir);
    const rows = db.select().from(dailyMetrics).all();
    expect(rows).toHaveLength(1);
    expect(rows[0].steps).toBe(200);
  });

  it('壊れたファイルはfailuresに記録し他のファイルは取り込む', async () => {
    writeFile('bad.json', 'not json');
    writeFile('2026-07-14.json', JSON.stringify({ date: '2026-07-14' }));
    const result = await runIngest(db, dir);
    expect(result.imported).toBe(1);
    expect(result.failures).toHaveLength(1);
    expect(result.failures[0].file).toBe('bad.json');
    const log = db.select().from(ingestedFiles).all();
    expect(log.find((r) => r.filename === 'bad.json')?.status).toBe('error');
  });

  it('json以外のファイルは無視する', async () => {
    writeFile('memo.txt', 'hello');
    const result = await runIngest(db, dir);
    expect(result).toEqual({ imported: 0, skipped: 0, failures: [] });
  });

  it('フォルダが存在しない場合はfailuresで返す（throwしない）', async () => {
    const result = await runIngest(db, path.join(dir, 'nope'));
    expect(result.imported).toBe(0);
    expect(result.failures).toHaveLength(1);
  });
});

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { loadDotEnv } from './env';

let dir: string;

afterEach(() => {
  if (dir) fs.rmSync(dir, { recursive: true, force: true });
  delete process.env.TEST_ENV_FOO;
  delete process.env.TEST_ENV_BAR;
});

function writeEnv(content: string): string {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'env-test-'));
  const file = path.join(dir, '.env');
  fs.writeFileSync(file, content);
  return file;
}

describe('loadDotEnv', () => {
  it('.envの変数をprocess.envに読み込む', () => {
    const file = writeEnv('TEST_ENV_FOO=hello\nTEST_ENV_BAR=world\n');
    loadDotEnv(file);
    expect(process.env.TEST_ENV_FOO).toBe('hello');
    expect(process.env.TEST_ENV_BAR).toBe('world');
  });

  it('すでに設定済みの環境変数は上書きしない（シェルからの指定が優先）', () => {
    process.env.TEST_ENV_FOO = 'from-shell';
    const file = writeEnv('TEST_ENV_FOO=from-file\n');
    loadDotEnv(file);
    expect(process.env.TEST_ENV_FOO).toBe('from-shell');
  });

  it('ファイルが存在しなくてもthrowしない', () => {
    expect(() => loadDotEnv('/nonexistent/.env')).not.toThrow();
  });
});

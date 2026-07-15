import fs from 'node:fs';
import { parseEnv } from 'node:util';

// .env を process.env に読み込む（tsxスクリプト用。Next.js本体は自前で.envを読む）。
// すでに設定済みの変数は上書きしない（シェルからの明示指定を優先）。
export function loadDotEnv(file = '.env'): void {
  let content: string;
  try {
    content = fs.readFileSync(file, 'utf8');
  } catch {
    return; // .envが無ければ既定値で動く
  }
  for (const [key, value] of Object.entries(parseEnv(content))) {
    if (!(key in process.env) && typeof value === 'string') {
      process.env[key] = value;
    }
  }
}

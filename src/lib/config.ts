import os from 'node:os';
import path from 'node:path';

export function getExportDir(): string {
  return (
    process.env.HEALTH_EXPORT_DIR ??
    path.join(os.homedir(), 'Library/Mobile Documents/com~apple~CloudDocs/HealthExport')
  );
}

export function todayJst(): string {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Tokyo' }).format(new Date());
}

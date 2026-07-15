import { describe, expect, it } from 'vitest';
import { getExportDir, todayJst } from './config';

describe('config', () => {
  it('HEALTH_EXPORT_DIR が設定されていればそれを返す', () => {
    process.env.HEALTH_EXPORT_DIR = '/tmp/export';
    expect(getExportDir()).toBe('/tmp/export');
    delete process.env.HEALTH_EXPORT_DIR;
  });

  it('未設定ならiCloud Driveの既定パスを返す', () => {
    delete process.env.HEALTH_EXPORT_DIR;
    expect(getExportDir()).toMatch(/Mobile Documents\/com~apple~CloudDocs\/HealthExport$/);
  });

  it('todayJst は YYYY-MM-DD を返す', () => {
    expect(todayJst()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

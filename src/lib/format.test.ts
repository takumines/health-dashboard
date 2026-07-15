import { describe, expect, it } from 'vitest';
import { formatMinutes, METRIC_LABELS } from './format';
import { METRIC_KEYS } from './metrics';

describe('formatMinutes', () => {
  it('時間と分に変換する', () => {
    expect(formatMinutes(390)).toBe('6時間30分');
    expect(formatMinutes(45)).toBe('45分');
    expect(formatMinutes(120)).toBe('2時間0分');
  });
});

describe('METRIC_LABELS', () => {
  it('全メトリクスキーのラベルが定義されている', () => {
    for (const key of METRIC_KEYS) {
      expect(METRIC_LABELS[key].label).toBeTruthy();
      expect(METRIC_LABELS[key].format(100)).toBeTruthy();
    }
  });
});

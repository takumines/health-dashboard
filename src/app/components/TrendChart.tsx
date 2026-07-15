'use client';

import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { WeeklyMetrics } from '@/lib/metrics';

type Props = { trend: WeeklyMetrics[] };

const tooltipStyle = {
  background: 'var(--card)',
  border: '1px solid var(--hairline)',
  borderRadius: 10,
  boxShadow: 'var(--shadow)',
  fontSize: 12,
  color: 'var(--ink)',
  padding: '8px 12px',
} as const;

function Chart({ data, dataKey, name, color }: { data: Record<string, unknown>[]; dataKey: string; name: string; color: string }) {
  return (
    <div className="chart">
      <h3>
        <span className="dot" style={{ background: color }} />
        {name}
      </h3>
      <ResponsiveContainer width="100%" height={190}>
        <LineChart data={data} margin={{ top: 4, right: 8, bottom: 0, left: -4 }}>
          <CartesianGrid vertical={false} stroke="var(--grid)" />
          <XAxis
            dataKey="week"
            fontSize={11}
            tickLine={false}
            axisLine={false}
            tick={{ fill: 'var(--ink-muted)' }}
            interval={2}
            tickMargin={6}
          />
          <YAxis fontSize={11} tickLine={false} axisLine={false} tick={{ fill: 'var(--ink-muted)' }} width={52} domain={['auto', 'auto']} />
          <Tooltip contentStyle={tooltipStyle} labelStyle={{ color: 'var(--ink-2)', fontWeight: 600 }} cursor={{ stroke: 'var(--hairline)' }} />
          <Line
            type="monotone"
            dataKey={dataKey}
            name={name}
            stroke={color}
            strokeWidth={2}
            dot={{ r: 3, strokeWidth: 0, fill: color }}
            activeDot={{ r: 4.5, strokeWidth: 2, stroke: 'var(--card)' }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function TrendChart({ trend }: Props) {
  const data = trend.map((w) => ({
    week: w.weekStart.slice(5), // MM-DD
    sleepHours: w.avgSleepMinutes === null ? null : Math.round((w.avgSleepMinutes / 60) * 10) / 10,
    restingHr: w.avgRestingHeartRate,
    hrv: w.avgHrvMs,
    steps: w.avgSteps,
  }));
  return (
    <section>
      <h2>週次トレンド（直近12週）</h2>
      <div className="charts">
        <Chart data={data} dataKey="sleepHours" name="平均睡眠時間（時間）" color="var(--c-sleep)" />
        <Chart data={data} dataKey="restingHr" name="安静時心拍（bpm）" color="var(--c-heart)" />
        <Chart data={data} dataKey="hrv" name="HRV（ms）" color="var(--c-hrv)" />
        <Chart data={data} dataKey="steps" name="歩数（日平均）" color="var(--c-activity)" />
      </div>
    </section>
  );
}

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

function Chart({ data, dataKey, name, color }: { data: Record<string, unknown>[]; dataKey: string; name: string; color: string }) {
  return (
    <div className="chart">
      <h3>{name}</h3>
      <ResponsiveContainer width="100%" height={200}>
        <LineChart data={data}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="week" fontSize={12} />
          <YAxis fontSize={12} />
          <Tooltip />
          <Line type="monotone" dataKey={dataKey} name={name} stroke={color} connectNulls />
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
        <Chart data={data} dataKey="sleepHours" name="平均睡眠時間（時間）" color="#5b8def" />
        <Chart data={data} dataKey="restingHr" name="安静時心拍（bpm）" color="#e0605e" />
        <Chart data={data} dataKey="hrv" name="HRV（ms）" color="#4fa36c" />
        <Chart data={data} dataKey="steps" name="歩数（日平均）" color="#c88a2b" />
      </div>
    </section>
  );
}

// デモ用: demo-export/ に約12週分の日次JSONを生成する
// 使い方: npm run seed && HEALTH_EXPORT_DIR=demo-export DB_PATH=./data/demo.db npm run dev
import fs from 'node:fs';
import path from 'node:path';

const dir = 'demo-export';
fs.mkdirSync(dir, { recursive: true });

function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Tokyo' }).format(new Date());
const rand = (min: number, max: number) => Math.round(min + Math.random() * (max - min));

for (let i = 84; i >= 1; i--) {
  const date = addDays(today, -i);
  const isRunDay = i % 3 === 0;
  const body = {
    date,
    metrics: {
      steps: rand(4000, 13000),
      activeEnergyKcal: rand(300, 700),
      exerciseMinutes: isRunDay ? rand(25, 50) : rand(5, 20),
      restingHeartRate: rand(54, 64),
      hrvMs: rand(30, 60),
      respiratoryRate: rand(140, 170) / 10,
      sleep: {
        start: `${addDays(date, -1)}T23:${rand(10, 59)}:00+09:00`,
        end: `${date}T06:${rand(10, 59)}:00+09:00`,
        totalMinutes: rand(320, 460),
        stages: { deep: rand(40, 70), core: rand(200, 280), rem: rand(60, 100), awake: rand(5, 30) },
      },
      ...(isRunDay ? { workouts: [{ type: 'ランニング', minutes: rand(25, 50), kcal: rand(250, 450) }] } : {}),
    },
  };
  fs.writeFileSync(path.join(dir, `${date}.json`), JSON.stringify(body, null, 2));
}

console.log(`generated 84 files in ${path.resolve(dir)}`);

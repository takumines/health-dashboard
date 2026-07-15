export type SleepStages = { deep?: number; core?: number; rem?: number; awake?: number };

export type Workout = { type: string; minutes: number; kcal?: number };

export type DailyMetrics = {
  date: string; // YYYY-MM-DD
  steps?: number;
  activeEnergyKcal?: number;
  exerciseMinutes?: number;
  restingHeartRate?: number;
  hrvMs?: number;
  respiratoryRate?: number;
  sleepStart?: string;
  sleepEnd?: string;
  sleepTotalMinutes?: number;
  sleepStages?: SleepStages;
  workouts?: Workout[];
};

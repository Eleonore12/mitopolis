export type Source = 'oura' | 'garmin' | 'manual' | 'demo';

export interface Workout {
  source: Source;
  type: string;
  start: string;
  minutes: number;
  /** Minutes en zone 2 (ou intensité modérée quand la source ne donne pas de zones). */
  zone2Min: number;
  /** Minutes intenses (zones 4-5, ou intensité « hard »). */
  hardMin: number;
  strength: boolean;
  /** Jour local de la séance (AAAA-MM-JJ), quand la source le donne. */
  day?: string;
}

/** Une journée normalisée, quelle que soit la source. Tous les champs de mesure sont facultatifs. */
export interface DailyRecord {
  day: string; // AAAA-MM-JJ
  sleepMin?: number;
  sleepScore?: number;
  hrvMs?: number;
  restingHr?: number;
  sedentaryMin?: number;
  inactivityAlerts?: number;
  steps?: number;
  vo2max?: number;
  proteinG?: number;
  /** Apports du jour (repas Foodvisor). */
  kcal?: number;
  carbsG?: number;
  fiberG?: number;
  fatG?: number;
  alcoholDrinks?: number;
  workouts: Workout[];
}

export type BuildingKind = 'P' | 'H' | 'T' | 'E' | 'G' | 'R';

export interface Placed {
  plot: [number, number];
  kind: BuildingKind;
  name: string;
  day: string;
}

export interface OuraTokens {
  access_token: string;
  refresh_token: string;
  expires_at: number;
  scope?: string;
}

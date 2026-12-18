import type { DailyRecord } from '../types';

/** 60 jours d'exemple, déterministes, pour faire tourner l'app avant la connexion des montres. */
export function demoDays(end = new Date(), n = 60): DailyRecord[] {
  const out: DailyRecord[] = [];
  const r = (k: number) => { const x = Math.sin(k * 12.9898) * 43758.5453; return x - Math.floor(x); };
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(end.getTime() - i * 86400000);
    const day = d.toISOString().slice(0, 10);
    const k = n - i;
    const dow = d.getUTCDay();
    const workouts = [] as DailyRecord['workouts'];
    if (dow === 0 || dow === 3) workouts.push({ source: 'demo', type: 'running', start: `${day}T08:00:00Z`, minutes: 35 + Math.round(r(k) * 15), zone2Min: 30 + Math.round(r(k) * 10), hardMin: dow === 3 ? 6 : 0, strength: false });
    if (dow === 2 || dow === 5) workouts.push({ source: 'demo', type: 'strength_training', start: `${day}T18:30:00Z`, minutes: 45, zone2Min: 5, hardMin: 0, strength: true });
    out.push({
      day,
      sleepMin: Math.round(380 + r(k + 1) * 90),
      sleepScore: Math.round(70 + r(k + 2) * 20),
      hrvMs: Math.round(50 + r(k + 3) * 20),
      restingHr: Math.round(52 + r(k + 4) * 6),
      sedentaryMin: Math.round(380 + r(k + 5) * 260),
      inactivityAlerts: Math.round(r(k + 6) * 4),
      steps: Math.round(6000 + r(k + 7) * 7000),
      proteinG: Math.round(60 + r(k + 8) * 45),
      alcoholDrinks: dow === 6 && r(k + 9) > 0.5 ? 1 : 0,
      vo2max: k > 40 ? 41 : k > 20 ? 39 : 38,
      workouts,
    });
  }
  return out;
}

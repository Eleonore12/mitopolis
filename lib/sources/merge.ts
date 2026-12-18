import type { DailyRecord, Workout } from '../types';

/**
 * Fusionne les journées de plusieurs sources.
 * Règles : Oura fait foi pour le sommeil, la HRV, la FC de repos et la sédentarité ;
 * Garmin fait foi pour les séances (meilleure fréquence cardiaque) et la VO2max.
 * Une séance Oura qui commence à moins de 15 min d'une séance Garmin est un doublon.
 */
export function mergeDays(...sets: DailyRecord[][]): DailyRecord[] {
  const out = new Map<string, DailyRecord>();
  for (const set of sets) for (const d of set) {
    const cur = out.get(d.day) ?? { day: d.day, workouts: [] };
    const merged: DailyRecord = { ...cur };
    for (const k of ['sleepMin', 'sleepScore', 'hrvMs', 'restingHr', 'sedentaryMin', 'inactivityAlerts', 'steps', 'proteinG', 'alcoholDrinks'] as const) {
      if (d[k] != null) merged[k] = d[k];
    }
    if (d.vo2max != null && (merged.vo2max == null || d.workouts.some((w) => w.source === 'garmin'))) merged.vo2max = d.vo2max;
    merged.workouts = dedupe([...cur.workouts, ...d.workouts]);
    out.set(d.day, merged);
  }
  return [...out.values()].sort((a, b) => a.day.localeCompare(b.day));
}

export function dedupe(ws: Workout[]): Workout[] {
  const garmin = ws.filter((w) => w.source === 'garmin');
  const others = ws.filter((w) => w.source !== 'garmin');
  const near = (a: Workout, b: Workout) => Math.abs(Date.parse(a.start) - Date.parse(b.start)) < 15 * 60 * 1000;
  const unique: Workout[] = [];
  for (const w of [...garmin, ...others]) {
    const dup = unique.find((u) => near(u, w));
    if (!dup) unique.push(w);
    // Garmin garde la séance, mais si Oura l'a classée en renforcement, elle le reste.
    else if (w.strength && !dup.strength) unique[unique.indexOf(dup)] = { ...dup, strength: true };
  }
  return unique.sort((a, b) => a.start.localeCompare(b.start));
}

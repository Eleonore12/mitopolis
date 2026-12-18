import { describe, expect, it } from 'vitest';
import { computeState, levelFromXp, placeBuilding, plateScore, scoreDay, weekBand, eraFromLevel } from '../lib/game/engine';
import { demoDays } from '../lib/game/demo';
import { normalizeOura, ouraWorkout } from '../lib/sources/oura';
import { garminMessage, garminWorkout, jwtExp, normalizeGarmin, zone2Band } from '../lib/sources/garmin';
import { dedupe, mergeDays } from '../lib/sources/merge';
import type { DailyRecord } from '../lib/types';

const day = (o: Partial<DailyRecord>): DailyRecord => ({ day: '2026-12-10', workouts: [], ...o });

describe('plateScore', () => {
  const T = { kcal: 1800, proteinG: 100, carbsG: 205, fatG: 61, fiberG: 27 };
  it('gives 10 bricks for a day on target', () => {
    expect(plateScore(day({ kcal: 1800, proteinG: 100, carbsG: 205, fatG: 61, fiberG: 27 }), T).bricks).toBe(10);
  });
  it('never rewards eating less than the targets', () => {
    const half = plateScore(day({ kcal: 900, proteinG: 50, carbsG: 100, fatG: 30, fiberG: 13 }), T).bricks;
    const full = plateScore(day({ kcal: 1800, proteinG: 100, carbsG: 205, fatG: 61, fiberG: 27 }), T).bricks;
    expect(half).toBeLessThan(full);
    expect(plateScore(day({ kcal: 300, proteinG: 10, carbsG: 30, fatG: 10, fiberG: 3 }), T).bricks).toBe(1);
  });
  it('lowers the score when carbs or calories are far above target', () => {
    const over = plateScore(day({ kcal: 3200, proteinG: 100, carbsG: 400, fatG: 120, fiberG: 27 }), T);
    expect(over.bricks).toBe(6);
  });
});

describe('scoreDay', () => {
  it('rewards zone 2 and steps with energy', () => {
    const r = scoreDay(day({ steps: 10000, workouts: [{ source: 'oura', type: 'running', start: '2026-12-10T08:00:00Z', minutes: 42, zone2Min: 42, hardMin: 0, strength: false }] }));
    expect(r.energy).toBe(42 + 5);
  });
  it('turns sleep into workers', () => {
    expect(scoreDay(day({ sleepMin: 460 })).workers).toBe(3);
    expect(scoreDay(day({ sleepMin: 400 })).workers).toBe(2);
    expect(scoreDay(day({ sleepMin: 350 })).workers).toBe(1);
  });
  it('spawns smog for alcohol, short nights and long sitting', () => {
    expect(scoreDay(day({ alcoholDrinks: 1 })).smog).toBe(120);
    expect(scoreDay(day({ sleepMin: 300, sedentaryMin: 600 })).smog).toBe(120);
    expect(scoreDay(day({ sleepMin: 460, sedentaryMin: 300 })).smog).toBe(0);
  });
  it('gives steel for strength and bricks for protein', () => {
    const r = scoreDay(day({ proteinG: 95, workouts: [{ source: 'garmin', type: 'strength_training', start: '2026-12-10T18:00:00Z', minutes: 45, zone2Min: 0, hardMin: 0, strength: true }] }));
    expect(r.steel).toBe(2);
    expect(r.bricks).toBe(9);
  });
});

describe('progression', () => {
  it('maps xp to levels and eras', () => {
    expect(levelFromXp(0)).toBe(1);
    expect(levelFromXp(40)).toBe(2);
    expect(eraFromLevel(4)).toBe(0);
    expect(eraFromLevel(5)).toBe(1);
    expect(eraFromLevel(12)).toBe(2);
    expect(eraFromLevel(30)).toBe(3);
  });
  it('builds a coherent state from demo data', () => {
    const s = computeState(demoDays(new Date('2026-12-17T12:00:00Z')), []);
    expect(s.level).toBeGreaterThan(1);
    expect(s.resources.energy).toBeGreaterThan(0);
    expect(s.cards).toHaveLength(3);
    expect(s.plotsFree).toHaveLength(3);
    expect(['Repos', 'Léger', 'Maintien', 'Construction', 'Surchauffe']).toContain(s.weekBand);
  });
  it('spends resources and finishes a site after the next night', () => {
    const days = demoDays(new Date('2026-12-17T12:00:00Z'));
    const s = computeState(days, []);
    const card = s.cards.find((c) => c.affordable);
    expect(card).toBeTruthy();
    const placed = placeBuilding(s, [], s.plotsFree[0], card!.name, '2026-12-17');
    const s2 = computeState(days, placed);
    expect(s2.resources.energy).toBe(s.resources.energy - card!.energy);
    expect(s2.placed[0].done).toBe(false);
    const s3 = computeState([...days, { day: '2026-12-18', sleepMin: 450, workouts: [] }], placed);
    expect(s3.placed[0].done).toBe(true);
  });
  it('refuses a building on a used plot', () => {
    const days = demoDays(new Date('2026-12-17T12:00:00Z'));
    const s = computeState(days, []);
    const placed = placeBuilding(s, [], s.plotsFree[0], s.cards[0].name, '2026-12-17');
    const s2 = computeState(days, placed);
    expect(() => placeBuilding(s2, placed, s.plotsFree[0], s.cards[0].name, '2026-12-17')).toThrow();
  });
  it('places the week in a band against its own baseline', () => {
    const mk = (e: number) => ({ day: 'x', energy: e, bricks: 0, steel: 0, workers: 2, xp: 0, smog: 0, events: [] });
    expect(weekBand([...Array(28)].map(() => mk(100)).concat([...Array(7)].map(() => mk(100))))).toBe('Maintien');
    expect(weekBand([...Array(28)].map(() => mk(100)).concat([...Array(7)].map(() => mk(140))))).toBe('Construction');
  });
});

describe('sources', () => {
  it('normalizes Oura collections into days', () => {
    const days = normalizeOura({
      dailyActivity: [{ day: '2026-12-16', steps: 8200, sedentary_time: 34800, inactivity_alerts: 3 }],
      dailySleep: [{ day: '2026-12-16', score: 82 }],
      sleep: [
        { day: '2026-12-16', type: 'long_sleep', total_sleep_duration: 25920, average_hrv: 61.4, lowest_heart_rate: 53 },
        { day: '2026-12-16', type: 'rest', total_sleep_duration: 1200 },
      ],
      workouts: [{ day: '2026-12-16', activity: 'running', intensity: 'moderate', start_datetime: '2026-12-16T07:00:00+01:00', end_datetime: '2026-12-16T07:42:00+01:00' }],
      tags: [{ start_day: '2026-12-16', tag_type_code: 'tag_generic_alcohol' }],
      vo2: [{ day: '2026-12-16', vo2_max: 40 }],
    });
    expect(days).toHaveLength(1);
    expect(days[0]).toMatchObject({ steps: 8200, sedentaryMin: 580, inactivityAlerts: 3, sleepScore: 82, sleepMin: 432, hrvMs: 61, restingHr: 53, alcoholDrinks: 1, vo2max: 40 });
    expect(days[0].workouts[0]).toMatchObject({ minutes: 42, zone2Min: 42, strength: false });
  });
  it('flags strength workouts from Oura', () => {
    expect(ouraWorkout({ activity: 'strength_training', intensity: 'hard', start_datetime: '2026-12-16T18:00:00Z', end_datetime: '2026-12-16T18:45:00Z' }).strength).toBe(true);
  });
  it('estimates zone 2 from Garmin average heart rate', () => {
    const [lo, hi] = zone2Band(1990, new Date('2026-12-17'));
    const w = garminWorkout({ activityType: 'running', startTimeInSeconds: 1765954800, durationInSeconds: 2520, averageHeartRateInBeatsPerMinute: Math.round((lo + hi) / 2) }, 1990);
    expect(w).toMatchObject({ minutes: 42, zone2Min: 42, hardMin: 0, source: 'garmin' });
  });
  it('uses Garmin time in heart-rate zones and the local day', () => {
    const w = garminWorkout({ activityType: { typeKey: 'running' }, startTimeGMT: '2026-12-16 23:30:00', startTimeLocal: '2026-12-17 00:30:00', duration: 3000, hrTimeInZone_1: 300, hrTimeInZone_2: 1500, hrTimeInZone_3: 600, hrTimeInZone_4: 480, hrTimeInZone_5: 120 }, 1990);
    expect(w).toMatchObject({ minutes: 50, zone2Min: 35, hardMin: 10, strength: false, day: '2026-12-17', start: '2026-12-16T23:30:00.000Z' });
  });
  it('groups Garmin sessions by day with VO2max', () => {
    const days = normalizeGarmin([
      { activityType: { typeKey: 'strength_training' }, startTimeGMT: '2026-12-15 17:00:00', startTimeLocal: '2026-12-15 18:00:00', duration: 2700 },
    ], 1990, new Map([['2026-12-16', 41.3]]));
    expect(days.map((d) => d.day)).toEqual(['2026-12-15', '2026-12-16']);
    expect(days[0].workouts[0].strength).toBe(true);
    expect(days[1].vo2max).toBe(41.3);
  });
  it('does not blame the key when Garmin is down', () => {
    expect(garminMessage('jeton', 504)).toContain('Ce n’est pas ta clé');
    expect(garminMessage('jeton', 401)).toContain('refuse la clé');
  });
  it('keeps a session as strength when Oura says so and Garmin does not', () => {
    const w = (source: 'oura' | 'garmin', type: string, strength: boolean) => ({ source, type, start: '2026-12-16T18:00:00Z', minutes: 45, zone2Min: 20, hardMin: 5, strength });
    const out = dedupe([w('garmin', 'indoor_cardio', false), w('oura', 'strength_training', true)]);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ source: 'garmin', strength: true });
  });
  it('reads the expiry of the Garmin JWT', () => {
    const payload = Buffer.from(JSON.stringify({ exp: 1766000000 })).toString('base64url');
    expect(jwtExp(`h.${payload}.s`)).toBe(1766000000);
  });
  it('merges sources and drops duplicate workouts', () => {
    const oura: DailyRecord[] = [{ day: '2026-12-16', sleepMin: 430, workouts: [{ source: 'oura', type: 'running', start: '2026-12-16T07:02:00Z', minutes: 40, zone2Min: 40, hardMin: 0, strength: false }] }];
    const garmin: DailyRecord[] = [{ day: '2026-12-16', workouts: [{ source: 'garmin', type: 'running', start: '2026-12-16T07:00:00Z', minutes: 42, zone2Min: 42, hardMin: 0, strength: false }] }];
    const m = mergeDays(oura, garmin);
    expect(m[0].sleepMin).toBe(430);
    expect(m[0].workouts).toHaveLength(1);
    expect(m[0].workouts[0].source).toBe('garmin');
  });
});

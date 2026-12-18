import type { DailyRecord, Placed } from '../types';
import { ERA_CONFIG, ERA_LEVEL, ERAS, NUTRITION, TARGETS, type Card, type NutritionTargets } from './catalog';

export type Tone = 'good' | 'warn' | 'raid' | 'shield';

export interface GameEvent {
  day: string;
  tag: string;
  title: string;
  effect: string;
  tone: Tone;
}

export interface DayResult {
  day: string;
  energy: number;
  bricks: number;
  steel: number;
  workers: number;
  xp: number;
  smog: number;
  events: GameEvent[];
}

export type WeekBand = 'Repos' | 'Léger' | 'Maintien' | 'Construction' | 'Surchauffe';

export interface GameState {
  level: number;
  era: number;
  eraName: string;
  xp: number;
  xpIntoLevel: number;
  xpForLevel: number;
  population: number;
  resources: { energy: number; bricks: number; steel: number };
  workers: { total: number; busy: number; free: number };
  defense: number;
  smog: number;
  raid: boolean;
  shield: boolean;
  night: boolean;
  weekBand: WeekBand;
  today: DayResult | null;
  feed: GameEvent[];
  sleptWellNights30: number;
  vo2max: number | null;
  goal: { kicker: string; title: string; sub: string; pct: number };
  placed: (Placed & { done: boolean })[];
  cards: (Card & { affordable: boolean })[];
  plotsFree: [number, number][];
}

const hm = (min: number) => `${Math.floor(min / 60)} h ${String(Math.round(min % 60)).padStart(2, '0')}`;

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
/** Atteindre au moins la cible (protéines, fibres). */
const atLeast = (v: number, t: number) => clamp01(v / t);
/** Rester proche de la cible (glucides, lipides, calories) : plein score à ±15 %, nul au-delà de ±50 %, en dessous comme au-dessus. */
const nearTarget = (v: number, t: number) => clamp01(1 - (Math.abs(v / t - 1) - 0.15) / 0.35);

/**
 * L'assiette du jour : 10 briques au maximum.
 * Protéines 3 et fibres 3 (au moins la cible), glucides 2, lipides 1 et calories 1 (proches de la cible).
 * Manger moins que la cible ne rapporte jamais plus.
 */
export function plateScore(d: DailyRecord, t: NutritionTargets = NUTRITION) {
  const parts = {
    protein: 3 * atLeast(d.proteinG ?? 0, t.proteinG),
    fiber: 3 * atLeast(d.fiberG ?? 0, t.fiberG),
    carbs: 2 * nearTarget(d.carbsG ?? 0, t.carbsG),
    fat: 1 * nearTarget(d.fatG ?? 0, t.fatG),
    kcal: 1 * nearTarget(d.kcal ?? 0, t.kcal),
  };
  return { bricks: Math.round(Object.values(parts).reduce((a, b) => a + b, 0)), parts };
}

/** Ce qu'une journée rapporte à la ville. Fonction pure, testée. */
export function scoreDay(d: DailyRecord, nutrition: NutritionTargets = NUTRITION): DayResult {
  const events: GameEvent[] = [];
  const zone2 = d.workouts.reduce((s, w) => s + w.zone2Min, 0);
  const hard = d.workouts.reduce((s, w) => s + w.hardMin, 0);
  const strength = d.workouts.filter((w) => w.strength).length;
  const steps = d.steps ?? 0;

  const energy = Math.round(zone2 + hard * 2 + steps / 2000);
  const steel = strength * 2;
  // Journées avec le détail des repas : score d'assiette. Sinon (données de démo), 10 g de protéines = 1 brique.
  const hasPlate = d.kcal != null;
  const bricks = hasPlate ? plateScore(d, nutrition).bricks : d.proteinG != null ? Math.floor(d.proteinG / 10) : 0;
  const workers = d.sleepMin == null ? 2 : d.sleepMin >= TARGETS.sleepGoodMin ? 3 : d.sleepMin >= TARGETS.sleepFloorMin ? 2 : 1;

  let smog = 0;
  if (d.alcoholDrinks) smog += 120 * d.alcoholDrinks;
  if (d.sleepMin != null && d.sleepMin < TARGETS.sleepFloorMin) smog += 80;
  if (d.sedentaryMin != null && d.sedentaryMin > TARGETS.sedentaryHighMin) smog += 40;

  if (d.sleepMin != null) {
    events.push(d.sleepMin >= TARGETS.sleepGoodMin
      ? { day: d.day, tag: 'OURA', title: `Nuit de ${hm(d.sleepMin)}`, effect: 'Bouclier levé · 3 ouvriers', tone: 'shield' }
      : d.sleepMin >= TARGETS.sleepFloorMin
        ? { day: d.day, tag: 'OURA', title: `Nuit de ${hm(d.sleepMin)}`, effect: `${workers} ouvriers au travail`, tone: 'good' }
        : { day: d.day, tag: 'OURA', title: `Nuit de ${hm(d.sleepMin)}`, effect: 'Nuit courte · le smog avance', tone: 'raid' });
  }
  for (const w of d.workouts) {
    const gain = Math.round(w.zone2Min + w.hardMin * 2);
    events.push({ day: d.day, tag: w.source === 'garmin' ? 'GARMIN' : w.source === 'demo' ? 'DÉMO' : 'OURA', title: `${w.minutes} min · ${w.type}`, effect: w.strength ? `+2 acier${gain ? ` · +${gain} énergie` : ''}` : `+${gain} énergie`, tone: 'good' });
  }
  if (d.sedentaryMin != null && d.sedentaryMin > TARGETS.sedentaryHighMin) {
    events.push({ day: d.day, tag: 'OURA', title: `${hm(d.sedentaryMin)} assise`, effect: 'Le quartier d’affaires s’éteint', tone: 'warn' });
  }
  if (hasPlate) {
    const r = (v?: number) => Math.round(v ?? 0);
    events.push({ day: d.day, tag: 'ASSIETTE', title: `Prot. ${r(d.proteinG)}/${nutrition.proteinG} · Fibres ${r(d.fiberG)}/${nutrition.fiberG} · Gluc. ${r(d.carbsG)}/${nutrition.carbsG} g`, effect: `+${bricks} brique${bricks > 1 ? 's' : ''}`, tone: bricks >= 5 ? 'good' : 'warn' });
  } else if (d.proteinG != null) events.push({ day: d.day, tag: 'REPAS', title: `${Math.round(d.proteinG)} g de protéines`, effect: `+${bricks} briques`, tone: 'good' });
  if (d.alcoholDrinks) events.push({ day: d.day, tag: 'RAID', title: `${d.alcoholDrinks} verre${d.alcoholDrinks > 1 ? 's' : ''}`, effect: 'Un front de smog arrive', tone: 'raid' });

  const xp = energy + bricks * 5 + steel * 10 + (d.sleepMin != null && d.sleepMin >= 420 ? 20 : 0);
  return { day: d.day, energy, bricks, steel, workers, xp, smog, events };
}

export const levelFromXp = (xp: number) => Math.floor(Math.sqrt(xp / 40)) + 1;
export const xpForLevel = (lvl: number) => 40 * (lvl - 1) ** 2;
export const eraFromLevel = (lvl: number) => ERA_LEVEL.reduce((e, min, i) => (lvl >= min ? i : e), 0);

/** Bande hebdomadaire, comme le Cardio Effort d'Oura : semaine en cours vs ta propre base. */
export function weekBand(results: DayResult[]): WeekBand {
  if (!results.length) return 'Repos';
  const last = results.slice(-7).reduce((s, r) => s + r.energy, 0);
  const base = results.slice(-35, -7);
  if (base.length < 7) return last > 0 ? 'Maintien' : 'Repos';
  const avgWeek = (base.reduce((s, r) => s + r.energy, 0) / base.length) * 7;
  const ratio = avgWeek ? last / avgWeek : 1;
  return ratio < 0.5 ? 'Repos' : ratio < 0.85 ? 'Léger' : ratio < 1.15 ? 'Maintien' : ratio < 1.5 ? 'Construction' : 'Surchauffe';
}

export function computeState(days: DailyRecord[], placed: Placed[], now = new Date(), nutrition: NutritionTargets = NUTRITION): GameState {
  const sorted = [...days].sort((a, b) => a.day.localeCompare(b.day));
  const results = sorted.map((d) => scoreDay(d, nutrition));
  const earned = results.reduce((s, r) => ({ energy: s.energy + r.energy, bricks: s.bricks + r.bricks, steel: s.steel + r.steel, xp: s.xp + r.xp }), { energy: 0, bricks: 0, steel: 0, xp: 0 });
  const spent = placed.reduce((s, p) => {
    const card = ERA_CONFIG.flatMap((e) => e.cards).find((c) => c.name === p.name);
    return card ? { energy: s.energy + card.energy, bricks: s.bricks + card.bricks, steel: s.steel + card.steel } : s;
  }, { energy: 0, bricks: 0, steel: 0 });

  const level = levelFromXp(earned.xp);
  const era = eraFromLevel(level);
  const today = results[results.length - 1] ?? null;
  const lastDay = sorted[sorted.length - 1];

  // Un chantier se termine dès qu'une nuit a été enregistrée après le jour où il a été lancé.
  const nightsAfter = (day: string) => sorted.some((d) => d.day > day && d.sleepMin != null);
  const withDone = placed.map((p) => ({ ...p, done: nightsAfter(p.day) }));
  const busy = withDone.filter((p) => !p.done).length;
  const totalWorkers = today?.workers ?? 2;

  // Smog : 3 derniers jours, atténué par le temps ; une bonne nuit le repousse.
  const recent = results.slice(-3);
  const smog = Math.round(recent.reduce((s, r, i) => s + r.smog * (i + 1) / recent.length, 0));
  const shield = lastDay?.sleepMin != null && lastDay.sleepMin >= TARGETS.sleepGoodMin;
  const raid = smog > 0 && !shield;

  const resources = { energy: earned.energy - spent.energy, bricks: earned.bricks - spent.bricks, steel: earned.steel - spent.steel };
  const cfg = ERA_CONFIG[era];
  const freeWorkers = Math.max(0, totalWorkers - busy);
  const usedPlots = withDone.map((p) => p.plot.join(','));
  const plotsFree = cfg.plots.filter((p) => !usedPlots.includes(p.join(',')));

  const last30 = sorted.slice(-30);
  const sleptWellNights30 = last30.filter((d) => (d.sleepMin ?? 0) >= 420).length;
  const vo2max = [...sorted].reverse().find((d) => d.vo2max != null)?.vo2max ?? null;

  const xpInto = earned.xp - xpForLevel(level);
  const xpSpan = xpForLevel(level + 1) - xpForLevel(level);
  const goal = era < 3
    ? { kicker: `PROCHAIN PALIER · ${ERAS[era + 1].toUpperCase()}`, title: `Niveau ${ERA_LEVEL[era + 1]} à atteindre`, sub: cfg.next, pct: Math.min(100, Math.round(((level - ERA_LEVEL[era]) / (ERA_LEVEL[era + 1] - ERA_LEVEL[era])) * 100)) }
    : { kicker: 'PROCHAINE MERVEILLE', title: 'Phare du Sommeil', sub: `${TARGETS.lighthouseNights} nuits de plus de 7 h · ${sleptWellNights30} sur ${TARGETS.lighthouseNights}`, pct: Math.round((sleptWellNights30 / TARGETS.lighthouseNights) * 100) };

  return {
    level, era, eraName: ERAS[era], xp: earned.xp, xpIntoLevel: xpInto, xpForLevel: xpSpan,
    population: Math.round(40 * level ** 1.35),
    resources,
    workers: { total: totalWorkers, busy, free: freeWorkers },
    defense: 1000 + level * 25 - smog,
    smog, raid, shield,
    night: now.getHours() >= 21 || now.getHours() < 7,
    weekBand: weekBand(results),
    today,
    feed: results.slice(-3).flatMap((r) => r.events).reverse().slice(0, 8),
    sleptWellNights30, vo2max, goal,
    placed: withDone,
    cards: cfg.cards.map((c) => ({ ...c, affordable: freeWorkers > 0 && resources.energy >= c.energy && resources.bricks >= c.bricks && resources.steel >= c.steel })),
    plotsFree,
  };
}

/** Vérifie et applique la pose d'un bâtiment. */
export function placeBuilding(state: GameState, placed: Placed[], plot: [number, number], cardName: string, day: string): Placed[] {
  const card = state.cards.find((c) => c.name === cardName);
  if (!card) throw new Error('Bâtiment inconnu pour cette ère.');
  if (!card.affordable) throw new Error('Pas assez de ressources ou d’ouvriers libres.');
  if (!state.plotsFree.some((p) => p[0] === plot[0] && p[1] === plot[1])) throw new Error('Parcelle indisponible.');
  return [...placed, { plot, kind: card.kind, name: card.name, day }];
}

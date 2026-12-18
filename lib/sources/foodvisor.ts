import type { DailyRecord } from '../types';

/**
 * Import de l'export « meals » de Foodvisor : un CSV avec une ligne par repas
 * (Date, Meal type, nutriments du repas, Food list), tout l'historique à chaque export.
 * Un repas est identifié par sa date et son type (déjeuner, dîner…) : réimporter un export
 * n'ajoute que les repas nouveaux, met à jour ceux modifiés dans Foodvisor et retire ceux
 * supprimés sur la période couverte par l'export.
 */
export interface Meal {
  date: string; // AAAA-MM-JJ
  type: string; // Lunch, Dinner, Snack, Breakfast
  kcal: number;
  proteinG: number;
  carbsG: number;
  fiberG: number;
  fatG: number;
  alcoholG: number;
  quantityG: number;
  foods: string;
}

export type MealStore = Record<string, Meal>;

export const mealKey = (m: Pick<Meal, 'date' | 'type'>) => `${m.date}|${m.type}`;

/** CSV RFC 4180 : virgules, guillemets doublés, retours à la ligne dans les champs entre guillemets. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  const s = text.replace(/^\uFEFF/, '');
  // Séparateur détecté sur la ligne d'en-tête : virgule (export Foodvisor) ou point-virgule (CSV ré-enregistré par Excel FR).
  const first = s.slice(0, s.search(/\r|\n/) >>> 0);
  const sep = (first.match(/;/g)?.length ?? 0) > (first.match(/,/g)?.length ?? 0) ? ';' : ',';
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c === '"') {
        if (s[i + 1] === '"') { field += '"'; i++; } else quoted = false;
      } else field += c;
    } else if (c === '"') quoted = true;
    else if (c === sep) { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && s[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.some((v) => v.trim() !== '')) rows.push(row);
      row = [];
    } else field += c;
  }
  row.push(field);
  if (row.some((v) => v.trim() !== '')) rows.push(row);
  return rows;
}

// En-têtes anglais de l'export, et leurs équivalents français au cas où l'app serait en français.
const COLS = {
  date: ['date'],
  type: ['meal type', 'type de repas', 'repas'],
  kcal: ['calories (cal)', 'calories (kcal)', 'calories'],
  proteinG: ['proteins (g)', 'protéines (g)', 'proteines (g)'],
  carbsG: ['carbohydrates (g)', 'glucides (g)'],
  fiberG: ['fibers (g)', 'fibres (g)'],
  fatG: ['fat (g)', 'lipides (g)', 'matières grasses (g)'],
  alcoholG: ['alcohol (g)', 'alcool (g)'],
  quantityG: ['quantity (g)', 'quantité (g)'],
  foods: ['food list', 'aliments', 'liste des aliments'],
} as const;

const num = (v: string | undefined) => {
  const n = Number(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
};

export function parseFoodvisor(text: string): Meal[] {
  const rows = parseCsv(text);
  if (rows.length < 2) throw new Error('Fichier vide ou illisible.');
  const head = rows[0].map((h) => h.trim().toLowerCase());
  const idx = Object.fromEntries(Object.entries(COLS).map(([k, names]) => [k, head.findIndex((h) => (names as readonly string[]).includes(h))])) as Record<keyof typeof COLS, number>;
  if (idx.date < 0 || idx.type < 0 || idx.proteinG < 0)
    throw new Error('Ce fichier ne ressemble pas à un export de repas Foodvisor (colonnes Date, Meal type et Proteins introuvables).');
  const meals: Meal[] = [];
  for (const r of rows.slice(1)) {
    const date = (r[idx.date] ?? '').trim().slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    const get = (k: keyof typeof COLS) => (idx[k] >= 0 ? r[idx[k]] : undefined);
    meals.push({
      date,
      type: (get('type') ?? '').trim() || 'Repas',
      kcal: num(get('kcal')),
      proteinG: num(get('proteinG')),
      carbsG: num(get('carbsG')),
      fiberG: num(get('fiberG')),
      fatG: num(get('fatG')),
      alcoholG: num(get('alcoholG')),
      quantityG: num(get('quantityG')),
      foods: (get('foods') ?? '').trim(),
    });
  }
  if (!meals.length) throw new Error('Aucun repas trouvé dans le fichier.');
  return meals;
}

const same = (a: Meal, b: Meal) => JSON.stringify(a) === JSON.stringify(b);

/** Fusionne un export dans les repas connus. L'export fait foi sur la période qu'il couvre. */
export function mergeMeals(existing: MealStore, incoming: Meal[]) {
  const next: MealStore = { ...existing };
  let added = 0, updated = 0, removed = 0;
  const seen = new Set<string>();
  const changedDays = new Set<string>();
  for (const m of incoming) {
    const k = mealKey(m);
    if (seen.has(k)) {
      // Deux lignes pour le même repas : on additionne (Foodvisor n'en produit pas, par prudence).
      const p = next[k];
      next[k] = { ...p, kcal: p.kcal + m.kcal, proteinG: p.proteinG + m.proteinG, carbsG: p.carbsG + m.carbsG, fiberG: p.fiberG + m.fiberG, fatG: p.fatG + m.fatG, alcoholG: p.alcoholG + m.alcoholG, quantityG: p.quantityG + m.quantityG, foods: [p.foods, m.foods].filter(Boolean).join(', ') };
      continue;
    }
    seen.add(k);
    if (!existing[k]) { added++; changedDays.add(m.date); }
    else if (!same(existing[k], m)) { updated++; changedDays.add(m.date); }
    next[k] = m;
  }
  const dates = incoming.map((m) => m.date).sort();
  const [from, to] = [dates[0], dates[dates.length - 1]];
  for (const k of Object.keys(existing)) {
    const m = existing[k];
    if (m.date >= from && m.date <= to && !seen.has(k)) { delete next[k]; removed++; changedDays.add(m.date); }
  }
  return { meals: next, added, updated, removed, days: changedDays.size, from, to };
}

/** 10 g d'alcool pur = un verre standard. */
export const drinksFromAlcohol = (g: number) => (g > 0 ? Math.max(1, Math.round(g / 10)) : 0);

/** Ajoute aux journées les apports des repas (calories, macros, fibres) et l'alcool. Les tags d'alcool Oura restent pris en compte. */
export function applyMeals(days: DailyRecord[], meals: MealStore): DailyRecord[] {
  const perDay = new Map<string, { protein: number; alcohol: number; kcal: number; carbs: number; fiber: number; fat: number }>();
  for (const m of Object.values(meals)) {
    const d = perDay.get(m.date) ?? { protein: 0, alcohol: 0, kcal: 0, carbs: 0, fiber: 0, fat: 0 };
    d.protein += m.proteinG;
    d.alcohol += m.alcoholG;
    d.kcal += m.kcal;
    d.carbs += m.carbsG;
    d.fiber += m.fiberG;
    d.fat += m.fatG;
    perDay.set(m.date, d);
  }
  const r1 = (v: number) => Math.round(v * 10) / 10;
  const out = new Map(days.map((d) => [d.day, { ...d }]));
  for (const [day, t] of perDay) {
    const d = out.get(day) ?? { day, workouts: [] };
    d.proteinG = r1(t.protein);
    d.kcal = Math.round(t.kcal);
    d.carbsG = r1(t.carbs);
    d.fiberG = r1(t.fiber);
    d.fatG = r1(t.fat);
    const drinks = drinksFromAlcohol(t.alcohol);
    if (drinks > (d.alcoholDrinks ?? 0)) d.alcoholDrinks = drinks;
    out.set(day, d);
  }
  return [...out.values()].sort((a, b) => a.day.localeCompare(b.day));
}

/** Totaux d'une journée saisis depuis une capture Foodvisor ou à la main. */
export interface DaySummary { kcal: number; proteinG: number; carbsG: number; fatG: number; fiberG: number; source: 'capture' | 'manuel'; at: string }
export type SummaryStore = Record<string, DaySummary>;

/** Les totaux saisis remplacent ceux des repas pour leur journée (l'alcool n'y figure pas et reste inchangé). */
export function applySummaries(days: DailyRecord[], summaries: SummaryStore): DailyRecord[] {
  const out = new Map(days.map((d) => [d.day, { ...d }]));
  for (const [day, s] of Object.entries(summaries)) {
    const d = out.get(day) ?? { day, workouts: [] };
    Object.assign(d, { kcal: s.kcal, proteinG: s.proteinG, carbsG: s.carbsG, fatG: s.fatG, fiberG: s.fiberG });
    out.set(day, d);
  }
  return [...out.values()].sort((a, b) => a.day.localeCompare(b.day));
}

/** Contrôle d'une saisie reçue par l'API. */
export function parseSummary(body: any): { day: string; summary: Omit<DaySummary, 'at'> } {
  const day = String(body?.date ?? '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new Error('Date invalide.');
  const n = (k: string, max: number) => {
    const v = Number(body?.[k]);
    if (!Number.isFinite(v) || v < 0 || v > max) throw new Error(`Valeur invalide : ${k}.`);
    return Math.round(v * 10) / 10;
  };
  return { day, summary: { kcal: Math.round(n('kcal', 8000)), proteinG: n('proteinG', 800), carbsG: n('carbsG', 800), fatG: n('fatG', 800), fiberG: n('fiberG', 800), source: body?.source === 'capture' ? 'capture' : 'manuel' } };
}

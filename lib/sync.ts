import { computeState } from './game/engine';
import { demoDays } from './game/demo';
import { nutritionTargets } from './game/targets';
import { applyMeals, applySummaries, mergeMeals, parseFoodvisor, parseSummary } from './sources/foodvisor';
import { fetchGarminActivities, fetchGarminVo2, garminConfigured, GarminError, garminToken, normalizeGarmin } from './sources/garmin';
import { mergeDays } from './sources/merge';
import { fetchOura, freshTokens, normalizeOura, ouraConfigured } from './sources/oura';
import * as store from './store';
import type { DailyRecord } from './types';

const iso = (d: Date) => d.toISOString().slice(0, 10);
// Sans PROFILE_BIRTH_YEAR, on suppose 35 ans (sert seulement aux zones cardio de secours).
const birthYear = () => Number(process.env.PROFILE_BIRTH_YEAR) || new Date().getFullYear() - 35;

export async function sync(): Promise<{ ok: boolean; log: string[]; days: number }> {
  const log: string[] = [];
  const existing = await store.getDays();
  const end = new Date();
  const start = new Date(Date.now() - (existing.length ? 14 : 90) * 86400000);
  const fresh: DailyRecord[][] = [];

  const tokens = await store.getOuraTokens();
  if (tokens && ouraConfigured()) {
    try {
      const { tokens: t, changed } = await freshTokens(tokens);
      if (changed) await store.setOuraTokens(t);
      const diag: string[] = [`autorisations : ${t.scope ?? 'non renvoyées par Oura'}`];
      const raw = await fetchOura(t.access_token, iso(start), iso(end), diag);
      log.push(...diag);
      const days = normalizeOura(raw);
      fresh.push(days);
      log.push(`Oura ${iso(start)} → ${iso(end)} : ${days.length} jours (activité ${raw.dailyActivity.length}, sommeil ${raw.sleep.length}, séances ${raw.workouts.length}, tags ${raw.tags.length})`);
    } catch (e) {
      log.push(`Oura : ${(e as Error).message}`);
    }
  } else log.push('Oura : pas encore connecté');

  if (garminConfigured()) {
    try {
      let cached = await store.getGarminToken();
      if (!cached || cached.exp - Date.now() / 1000 < 3600) {
        cached = await garminToken(process.env.GARMIN_API_KEY!);
        await store.setGarminToken(cached);
      }
      // Premier passage Garmin : 90 jours d'historique, même si Oura a déjà rempli la ville.
      const backfilled = await store.getGarminBackfill();
      const gStart = backfilled ? start : new Date(Date.now() - 90 * 86400000);
      let acts: any[];
      try {
        acts = await fetchGarminActivities(cached.token, iso(gStart), iso(end));
      } catch (e) {
        // Jeton en cache refusé : on en redemande un, une fois.
        if (!(e instanceof GarminError) || (e.status !== 401 && e.status !== 403)) throw e;
        cached = await garminToken(process.env.GARMIN_API_KEY!);
        await store.setGarminToken(cached);
        acts = await fetchGarminActivities(cached.token, iso(gStart), iso(end));
      }
      let vo2 = new Map<string, number>();
      let vo2Note = '';
      try { vo2 = await fetchGarminVo2(cached.token, iso(gStart), iso(end)); }
      catch (e) { vo2Note = ` (VO2max indisponible : ${(e as Error).message})`; }
      const days = normalizeGarmin(acts, birthYear(), vo2);
      fresh.push(days);
      if (!backfilled) await store.setGarminBackfill(new Date().toISOString());
      const types = [...new Set(acts.map((a) => a?.activityType?.typeKey).filter(Boolean))].slice(0, 4).join(', ');
      const lastVo2 = [...vo2.values()].pop();
      log.push(`Garmin ${iso(gStart)} → ${iso(end)} : ${acts.length} séances${types ? ` (${types})` : ''} · VO2max ${lastVo2 ?? 'aucune'}${vo2Note}`);
    } catch (e) {
      log.push(`Garmin : ${(e as Error).message}`);
    }
  } else log.push('Garmin : pas encore configuré');

  const stamp = new Date().toISOString();
  await store.setSyncLog([...(await store.getSyncLog()), `${stamp} · ${log.join(' · ')}`]);
  if (!fresh.length || !fresh.some((f) => f.length)) return { ok: false, log, days: existing.length };
  // Les journées fraîches remplacent les anciennes pour la même date ; le reste est conservé.
  const freshMerged = mergeDays(...fresh);
  const keep = existing.filter((d) => !freshMerged.some((f) => f.day === d.day));
  const all = mergeDays(keep, freshMerged).slice(-400);
  await store.setDays(all);
  await store.setLastSync(stamp);
  return { ok: true, log, days: all.length };
}

/** Importe un export de repas Foodvisor : ajoute les nouveaux repas, met à jour les modifiés. */
export async function importFoodvisor(text: string) {
  const at = new Date().toISOString();
  try {
    const incoming = parseFoodvisor(text);
    const r = mergeMeals(await store.getMeals(), incoming);
    await store.setMeals(r.meals);
    await store.setMealsImport(at);
    // L'export, plus détaillé, fait foi pour les jours qu'il contient : les captures de ces jours-là s'effacent.
    const summaries = await store.getDaySummaries();
    const covered = new Set(incoming.map((m) => m.date));
    const kept = Object.fromEntries(Object.entries(summaries).filter(([d]) => !covered.has(d)));
    if (Object.keys(kept).length !== Object.keys(summaries).length) await store.setDaySummaries(kept);
    const total = Object.keys(r.meals).length;
    const msg = r.added + r.updated + r.removed === 0
      ? `Foodvisor : rien de nouveau (${total} repas déjà connus)`
      : `Foodvisor ${r.from} → ${r.to} : ${r.added} nouveau${r.added > 1 ? 'x' : ''} repas, ${r.updated} modifié${r.updated > 1 ? 's' : ''}, ${r.removed} retiré${r.removed > 1 ? 's' : ''} · ${r.days} jour${r.days > 1 ? 's' : ''} mis à jour · ${total} repas au total`;
    await store.setSyncLog([...(await store.getSyncLog()), `${at} · ${msg}`]);
    return { ok: true as const, message: msg, added: r.added, updated: r.updated, removed: r.removed, total };
  } catch (e) {
    const msg = `Import Foodvisor impossible : ${(e as Error).message}`;
    await store.setSyncLog([...(await store.getSyncLog()), `${at} · ${msg}`]);
    return { ok: false as const, message: msg };
  }
}

/** Enregistre les totaux d'une journée (capture Foodvisor ou saisie à la main). */
export async function saveDaySummary(body: unknown) {
  const { day, summary } = parseSummary(body);
  const at = new Date().toISOString();
  await store.setDaySummaries({ ...(await store.getDaySummaries()), [day]: { ...summary, at } });
  await store.setSyncLog([...(await store.getSyncLog()), `${at} · Assiette du ${day} (${summary.source === 'capture' ? 'capture' : 'saisie'}) : ${summary.kcal} kcal · P ${summary.proteinG} · G ${summary.carbsG} · L ${summary.fatG} · F ${summary.fiberG} g`]);
  return day;
}

export async function loadGame() {
  const stored = await store.getDays();
  const meals = await store.getMeals();
  const summaries = await store.getDaySummaries();
  const mealCount = Object.keys(meals).length;
  const live = stored.length > 0 || mealCount > 0 || Object.keys(summaries).length > 0;
  const days = live ? applySummaries(applyMeals(stored, meals), summaries) : demoDays(new Date(), Number(process.env.DEMO_DAYS) || 60);
  const placed = await store.getPlaced();
  return {
    state: computeState(days, placed, new Date(), nutritionTargets()),
    nutrition: nutritionTargets(),
    mode: live ? ('live' as const) : ('demo' as const),
    sources: { oura: Boolean(await store.getOuraTokens()), ouraReady: ouraConfigured(), garmin: garminConfigured() },
    persistent: store.hasPersistentStore(),
    meals: { count: mealCount, lastImport: await store.getMealsImport(), days: summaries },
    lastSync: await store.getLastSync(),
    syncLog: (await store.getSyncLog()).slice(-5).reverse(),
  };
}

export type GameData = Awaited<ReturnType<typeof loadGame>>;

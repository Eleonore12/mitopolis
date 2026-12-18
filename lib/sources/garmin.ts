import type { DailyRecord, Workout } from '../types';

/**
 * API personnelle Garmin Connect. Chemins repris du client officiel de Garmin
 * (github.com/garmin/connect-personal-api-python) :
 * - POST /personalapitoken-service/personal-api/personal-api-key/token (en-tête `ApiKey <clé>`)
 *   renvoie un JWT brut, valable 24 h ; pas de jeton de rafraîchissement.
 * - GET /activitylist-service/activities/search/activities?start&limit&startDate&endDate
 * - GET /metrics-service/metrics/maxmet/daily/{début}/{fin} (VO2max quotidienne)
 */
const BASE = 'https://personal.connectapi.garmin.com';
const TOKEN_PATH = '/personalapitoken-service/personal-api/personal-api-key/token';
const ACTIVITIES_PATH = '/activitylist-service/activities/search/activities';
const PAGE = 100;

export const garminConfigured = () => Boolean(process.env.GARMIN_API_KEY);

/** Expiration (secondes Unix) d'un JWT, sans vérifier sa signature. */
export function jwtExp(token: string): number {
  try {
    const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return Number(JSON.parse(Buffer.from(part, 'base64').toString('utf8')).exp) || 0;
  } catch {
    return 0;
  }
}

export class GarminError extends Error {
  constructor(message: string, readonly status?: number) { super(message); }
}

/** Message clair selon le code renvoyé par Garmin. */
export function garminMessage(step: 'jeton' | 'activités' | 'VO2max', status: number): string {
  if (status === 401 || status === 403)
    return step === 'jeton'
      ? `Garmin refuse la clé (${status}) : expirée, supprimée ou mal copiée. Crée-en une nouvelle et remplace GARMIN_API_KEY.`
      : `Garmin refuse le jeton (${status}).`;
  if (status === 404) return step === 'jeton' ? 'Garmin ne reconnaît pas la clé (404) : vérifie qu’elle est active dans Garmin Connect.' : `Garmin ${step} : introuvable (404).`;
  if (status === 429) return 'Garmin limite les appels (429) : nouvel essai à la prochaine synchro.';
  if (status >= 500) return `Le service Garmin ne répond pas (${status}). Ce n’est pas ta clé : réessaie dans quelques minutes.`;
  return `Garmin ${step} : erreur ${status}.`;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Échange clé → jeton, avec deux nouveaux essais si Garmin est lent ou en erreur (5xx, 429, réseau). */
export async function garminToken(apiKey: string): Promise<{ token: string; exp: number }> {
  let last: GarminError | null = null;
  for (const wait of [0, 1500, 4000]) {
    if (wait) await sleep(wait);
    let res: Response;
    try {
      res = await fetch(BASE + TOKEN_PATH, { method: 'POST', headers: { Accept: '*/*', Authorization: `ApiKey ${apiKey.trim()}` }, cache: 'no-store' });
    } catch {
      last = new GarminError('Garmin injoignable (réseau).');
      continue;
    }
    if (res.ok) {
      let token = (await res.text()).trim();
      if (token.startsWith('{')) {
        const j = JSON.parse(token);
        token = String(j.access_token ?? j.accessToken ?? j.token ?? '');
      } else if (token.startsWith('"')) token = JSON.parse(token);
      if (!token) throw new GarminError('Réponse de jeton Garmin inattendue.');
      return { token, exp: jwtExp(token) || Math.floor(Date.now() / 1000) + 20 * 3600 };
    }
    last = new GarminError(garminMessage('jeton', res.status), res.status);
    if (res.status < 500 && res.status !== 429) break; // inutile de réessayer une clé refusée
  }
  throw last!;
}

async function get(token: string, path: string, step: 'activités' | 'VO2max'): Promise<any> {
  const res = await fetch(BASE + path, { headers: { Accept: 'application/json', Authorization: `Bearer ${token}` }, cache: 'no-store' });
  if (!res.ok) throw new GarminError(garminMessage(step, res.status), res.status);
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

export async function fetchGarminActivities(token: string, startDate: string, endDate: string): Promise<any[]> {
  const all: any[] = [];
  for (let page = 0; page < 10; page++) {
    const q = new URLSearchParams({ start: String(page * PAGE), limit: String(PAGE), startDate, endDate });
    const j = await get(token, `${ACTIVITIES_PATH}?${q}`, 'activités');
    const list: any[] = Array.isArray(j) ? j : (j?.activities ?? j?.activityList ?? j?.data ?? []);
    all.push(...list);
    if (list.length < PAGE) break;
  }
  return all;
}

/** VO2max quotidienne : [{ generic: { calendarDate, vo2MaxPreciseValue, vo2MaxValue }, cycling }]. */
export async function fetchGarminVo2(token: string, startDate: string, endDate: string): Promise<Map<string, number>> {
  const j = await get(token, `/metrics-service/metrics/maxmet/daily/${startDate}/${endDate}`, 'VO2max');
  const out = new Map<string, number>();
  for (const item of Array.isArray(j) ? j : []) {
    for (const g of [item?.generic, item?.running, item?.cycling, item]) {
      const day = g?.calendarDate;
      const v = Number(g?.vo2MaxPreciseValue ?? g?.vo2MaxValue);
      if (day && v > 0) { out.set(String(day).slice(0, 10), v); break; }
    }
  }
  return out;
}

const STRENGTH = /strength|weight|hiit|crossfit|functional|resistance|musculation|bootcamp/i;

/** Zone 2 ≈ 60-70 % de la FC max estimée (220 − âge). Sert seulement quand Garmin ne donne pas le temps par zone. */
export const zone2Band = (birthYear: number, now = new Date()) => {
  const max = 220 - (now.getFullYear() - birthYear);
  return [Math.round(max * 0.6), Math.round(max * 0.7), max] as const;
};

/** « 2026-12-01 07:30:00 » (heure GMT de Garmin) → millisecondes. */
const gmt = (s: unknown) => (typeof s === 'string' ? Date.parse(s.includes('T') ? s : s.replace(' ', 'T') + 'Z') : NaN);

export function garminWorkout(a: any, birthYear: number): Workout | null {
  const startMs = a.startTimeInSeconds != null ? Number(a.startTimeInSeconds) * 1000 : gmt(a.startTimeGMT);
  const durSec = Number(a.durationInSeconds ?? a.duration ?? a.elapsedDuration ?? a.movingDuration);
  if (!Number.isFinite(startMs) || !Number.isFinite(durSec) || durSec <= 0) return null;
  const minutes = Math.round(durSec / 60);
  const type = String(a.activityType?.typeKey ?? a.activityType ?? a.activityName ?? 'activité');
  const zones = [1, 2, 3, 4, 5].map((z) => Number(a[`hrTimeInZone_${z}`] ?? 0) / 60);
  let zone2Min = 0, hardMin = 0;
  if (zones.some((m) => m > 0)) {
    // Temps réel par zone : zones 2-3 = endurance, zones 4-5 = intense.
    zone2Min = Math.round(zones[1] + zones[2]);
    hardMin = Math.round(zones[3] + zones[4]);
  } else {
    const hr = Number(a.averageHeartRateInBeatsPerMinute ?? a.averageHR ?? a.avgHr ?? 0);
    const [lo, hi] = zone2Band(birthYear);
    if (hr >= lo && hr <= hi) zone2Min = minutes;
    else if (hr > hi) { hardMin = Math.round(minutes * 0.6); zone2Min = minutes - hardMin; }
    else if (!hr) zone2Min = Math.round(minutes * 0.5);
  }
  const local = typeof a.startTimeLocal === 'string' ? a.startTimeLocal.slice(0, 10) : undefined;
  return { source: 'garmin', type, start: new Date(startMs).toISOString(), day: local, minutes, zone2Min, hardMin, strength: STRENGTH.test(type) };
}

export function normalizeGarmin(activities: any[], birthYear: number, vo2 = new Map<string, number>()): DailyRecord[] {
  const days = new Map<string, DailyRecord>();
  const dayOf = (d: string) => {
    if (!days.has(d)) days.set(d, { day: d, workouts: [] });
    return days.get(d)!;
  };
  for (const a of activities) {
    const w = garminWorkout(a, birthYear);
    if (!w) continue;
    const d = dayOf(w.day ?? w.start.slice(0, 10));
    d.workouts.push(w);
    if (Number(a.vO2MaxValue) > 0) d.vo2max = Number(a.vO2MaxValue);
  }
  for (const [day, v] of vo2) dayOf(day).vo2max = v;
  return [...days.values()].sort((a, b) => a.day.localeCompare(b.day));
}

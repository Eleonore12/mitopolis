import type { DailyRecord, OuraTokens, Workout } from '../types';

const AUTH_URL = 'https://cloud.ouraring.com/oauth/authorize';
const TOKEN_URL = 'https://api.ouraring.com/oauth/token';
const API = 'https://api.ouraring.com/v2/usercollection/';
export const OURA_SCOPES = 'email personal daily heartrate workout tag';

const env = (k: string) => {
  const v = process.env[k];
  if (!v) throw new Error(`Variable ${k} manquante (voir .env.example).`);
  return v;
};

export const ouraConfigured = () => Boolean(process.env.OURA_CLIENT_ID && process.env.OURA_CLIENT_SECRET && process.env.OURA_REDIRECT_URI);

export const authorizeUrl = (state: string) => {
  const u = new URL(AUTH_URL);
  u.searchParams.set('response_type', 'code');
  u.searchParams.set('client_id', env('OURA_CLIENT_ID'));
  u.searchParams.set('redirect_uri', env('OURA_REDIRECT_URI'));
  u.searchParams.set('scope', OURA_SCOPES);
  u.searchParams.set('state', state);
  return u.toString();
};

async function tokenRequest(body: Record<string, string>): Promise<OuraTokens> {
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ ...body, client_id: env('OURA_CLIENT_ID'), client_secret: env('OURA_CLIENT_SECRET') }),
  });
  if (!res.ok) throw new Error(`Oura a refusé la demande de jeton (${res.status}).`);
  const j = await res.json();
  return { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: Date.now() + (Number(j.expires_in) || 3600) * 1000, scope: typeof j.scope === 'string' ? j.scope : undefined };
}

export const exchangeCode = (code: string) => tokenRequest({ grant_type: 'authorization_code', code, redirect_uri: env('OURA_REDIRECT_URI') });
export const refreshTokens = async (t: OuraTokens) => { const n = await tokenRequest({ grant_type: 'refresh_token', refresh_token: t.refresh_token }); return { ...n, scope: n.scope ?? t.scope }; };

/** Renvoie des jetons valides, rafraîchis si besoin, et indique s'ils ont changé. */
export async function freshTokens(t: OuraTokens): Promise<{ tokens: OuraTokens; changed: boolean }> {
  if (t.expires_at - Date.now() > 5 * 60 * 1000) return { tokens: t, changed: false };
  return { tokens: await refreshTokens(t), changed: true };
}

async function collection(token: string, name: string, start: string, end: string): Promise<any[]> {
  const out: any[] = [];
  let next: string | null = null;
  do {
    const u = new URL(API + name);
    u.searchParams.set('start_date', start);
    u.searchParams.set('end_date', end);
    if (next) u.searchParams.set('next_token', next);
    const res = await fetch(u, { headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) {
      const detail = (await res.text().catch(() => '')).slice(0, 120);
      throw new Error(`Oura ${name} : erreur ${res.status}${detail ? ` (${detail})` : ''}`);
    }
    const j = await res.json();
    out.push(...(j.data ?? []));
    next = j.next_token ?? null;
  } while (next);
  return out;
}

export interface OuraRaw {
  dailyActivity: any[];
  dailySleep: any[];
  sleep: any[];
  workouts: any[];
  tags: any[];
  vo2: any[];
}

export async function fetchOura(token: string, start: string, end: string, diag: string[] = []): Promise<OuraRaw> {
  const opt = (p: Promise<any[]>) => p.catch(() => [] as any[]);
  // Vérifie d'abord que le jeton est accepté : une erreur claire vaut mieux que des listes vides.
  const me = await fetch(API + 'personal_info', { headers: { Authorization: `Bearer ${token}` } });
  if (!me.ok) throw new Error(`Oura refuse l'accès (${me.status}). Reconnecte Oura et vérifie ton abonnement.`);
  const info = await me.json().catch(() => ({}));
  const probe = await fetch(API + 'daily_sleep', { headers: { Authorization: `Bearer ${token}` } });
  const probeText = await probe.text().catch(() => '');
  diag.push(`compte ${info?.email ?? (info?.id ? String(info.id).slice(0, 6) + '… (e-mail non partagé)' : '?')} · test daily_sleep sans dates : ${probe.status} ${probeText.slice(0, 80)}`);
  const [dailyActivity, dailySleep, sleep, workouts, tags, vo2] = await Promise.all([
    collection(token, 'daily_activity', start, end),
    collection(token, 'daily_sleep', start, end),
    collection(token, 'sleep', start, end),
    collection(token, 'workout', start, end),
    opt(collection(token, 'enhanced_tag', start, end)),
    opt(collection(token, 'vO2_max', start, end)),
  ]);
  return { dailyActivity, dailySleep, sleep, workouts, tags, vo2 };
}

const STRENGTH = /strength|weight|crossfit|functional|hiit|resistance|musculation/i;

export function ouraWorkout(w: any): Workout {
  const minutes = Math.max(0, Math.round((Date.parse(w.end_datetime) - Date.parse(w.start_datetime)) / 60000)) || 0;
  const intensity = String(w.intensity ?? '').toLowerCase();
  const hardMin = intensity === 'hard' ? Math.round(minutes * 0.6) : 0;
  const zone2Min = intensity === 'moderate' ? minutes : intensity === 'hard' ? minutes - hardMin : Math.round(minutes * 0.3);
  return { source: 'oura', type: String(w.activity ?? 'activité'), start: w.start_datetime, minutes, zone2Min, hardMin, strength: STRENGTH.test(String(w.activity ?? '')) };
}

/** Transforme les collections Oura en journées. */
export function normalizeOura(raw: OuraRaw): DailyRecord[] {
  const days = new Map<string, DailyRecord>();
  const at = (day: string) => {
    if (!days.has(day)) days.set(day, { day, workouts: [] });
    return days.get(day)!;
  };
  for (const a of raw.dailyActivity) {
    const d = at(a.day);
    if (a.steps != null) d.steps = a.steps;
    if (a.sedentary_time != null) d.sedentaryMin = Math.round(a.sedentary_time / 60);
    if (a.inactivity_alerts != null) d.inactivityAlerts = a.inactivity_alerts;
  }
  for (const s of raw.dailySleep) if (s.score != null) at(s.day).sleepScore = s.score;
  const longest = new Map<string, any>();
  for (const s of raw.sleep) {
    if (s.type && !['long_sleep', 'sleep'].includes(s.type)) continue;
    const cur = longest.get(s.day);
    if (!cur || (s.total_sleep_duration ?? 0) > (cur.total_sleep_duration ?? 0)) longest.set(s.day, s);
  }
  for (const [day, s] of longest) {
    const d = at(day);
    if (s.total_sleep_duration != null) d.sleepMin = Math.round(s.total_sleep_duration / 60);
    if (s.average_hrv != null) d.hrvMs = Math.round(s.average_hrv);
    if (s.lowest_heart_rate != null) d.restingHr = s.lowest_heart_rate;
  }
  for (const w of raw.workouts) at(w.day).workouts.push(ouraWorkout(w));
  for (const t of raw.tags) {
    const label = `${t.tag_type_code ?? ''} ${t.custom_name ?? ''}`;
    if (!/alcohol|alcool|wine|vin|beer|bi[eè]re/i.test(label)) continue;
    const day = t.start_day ?? String(t.start_time ?? '').slice(0, 10);
    if (day) at(day).alcoholDrinks = (at(day).alcoholDrinks ?? 0) + 1;
  }
  for (const v of raw.vo2) if (v.vo2_max != null) at(v.day).vo2max = v.vo2_max;
  return [...days.values()].sort((a, b) => a.day.localeCompare(b.day));
}

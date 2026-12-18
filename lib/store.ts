import { Redis } from '@upstash/redis';
import type { DailyRecord, OuraTokens, Placed } from './types';
import type { MealStore, SummaryStore } from './sources/foodvisor';

/**
 * Stockage clé-valeur. Upstash Redis en production ; en mémoire si les variables
 * KV_REST_API_URL / KV_REST_API_TOKEN sont absentes (mode démo, rien n'est conservé).
 */
interface KV {
  get<T>(key: string): Promise<T | null>;
  set(key: string, value: unknown): Promise<void>;
  del(key: string): Promise<void>;
}

const memory = new Map<string, unknown>();
const memoryKV: KV = {
  async get<T>(key: string) { return (memory.has(key) ? (memory.get(key) as T) : null); },
  async set(key, value) { memory.set(key, value); },
  async del(key) { memory.delete(key); },
};

let kv: KV | null = null;
export const hasPersistentStore = () => Boolean(process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN);

const store = (): KV => {
  if (kv) return kv;
  if (hasPersistentStore()) {
    const redis = new Redis({ url: process.env.KV_REST_API_URL!, token: process.env.KV_REST_API_TOKEN! });
    kv = {
      async get<T>(key: string) { return (await redis.get<T>(key)) ?? null; },
      async set(key, value) { await redis.set(key, value); },
      async del(key) { await redis.del(key); },
    };
  } else {
    kv = memoryKV;
  }
  return kv;
};

const K = {
  oura: 'mito:oura:tokens',
  ouraState: 'mito:oura:state',
  days: 'mito:days',
  placed: 'mito:placed',
  lastSync: 'mito:lastSync',
  syncLog: 'mito:syncLog',
  garminToken: 'mito:garmin:token',
  garminBackfill: 'mito:garmin:backfill',
  meals: 'mito:meals',
  mealsImport: 'mito:meals:lastImport',
  daySummaries: 'mito:meals:days',
};

export const getOuraTokens = () => store().get<OuraTokens>(K.oura);
export const setOuraTokens = (t: OuraTokens) => store().set(K.oura, t);
export const getOuraState = () => store().get<string>(K.ouraState);
export const setOuraState = (s: string) => store().set(K.ouraState, s);

export const getDays = async () => (await store().get<DailyRecord[]>(K.days)) ?? [];
export const setDays = (d: DailyRecord[]) => store().set(K.days, d);

export const getPlaced = async () => (await store().get<Placed[]>(K.placed)) ?? [];
export const setPlaced = (p: Placed[]) => store().set(K.placed, p);

export const getLastSync = () => store().get<string>(K.lastSync);
export const setLastSync = (iso: string) => store().set(K.lastSync, iso);
export const getSyncLog = async () => (await store().get<string[]>(K.syncLog)) ?? [];
export const setSyncLog = (l: string[]) => store().set(K.syncLog, l.slice(-20));

export const getGarminToken = () => store().get<{ token: string; exp: number }>(K.garminToken);
export const setGarminToken = (t: { token: string; exp: number }) => store().set(K.garminToken, t);
export const getGarminBackfill = () => store().get<string>(K.garminBackfill);
export const setGarminBackfill = (iso: string) => store().set(K.garminBackfill, iso);

export const getMeals = async () => (await store().get<MealStore>(K.meals)) ?? {};
export const setMeals = (m: MealStore) => store().set(K.meals, m);
export const getMealsImport = () => store().get<string>(K.mealsImport);
export const setMealsImport = (iso: string) => store().set(K.mealsImport, iso);
export const getDaySummaries = async () => (await store().get<SummaryStore>(K.daySummaries)) ?? {};
export const setDaySummaries = (s: SummaryStore) => store().set(K.daySummaries, s);

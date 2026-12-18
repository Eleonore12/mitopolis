'use client';

import { useEffect, useMemo, useState } from 'react';
import { ERA_CONFIG, ERAS } from '@/lib/game/catalog';
import { ICON, buildScene, thumb } from '@/lib/render/world';
import type { GameData } from '@/lib/sync';
import CityScene, { PartG } from './CityScene';

const fmt = (n: number) => Math.round(n).toLocaleString('fr-FR');
const TONE: Record<string, string> = { good: '#8FE3A4', warn: '#F5C26B', raid: '#C9A7FF', shield: '#8FD0FF' };
const BAND: Record<string, string> = { Repos: '#9AA6B8', Léger: '#A9C7E8', Maintien: '#8FE3A4', Construction: '#E9C46A', Surchauffe: '#FF9A8A' };

type Sheet = null | 'journal' | 'settings' | 'meal';
type MealForm = { date: string; kcal: string; proteinG: string; carbsG: string; fatG: string; fiberG: string; source: 'capture' | 'manuel'; note?: string };
/** Date locale AAAA-MM-JJ, décalée de `offset` jours. */
const localDay = (offset = 0) => { const d = new Date(Date.now() + offset * 86400000); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };

export default function CityApp({ initial, notice }: { initial: GameData; notice: string | null }) {
  const [game, setGame] = useState(initial);
  const [build, setBuild] = useState(false);
  const [sel, setSel] = useState(0);
  const [busy, setBusy] = useState(false);
  const [importing, setImporting] = useState(false);
  const [mealForm, setMealForm] = useState<MealForm | null>(null);
  const [ocrPct, setOcrPct] = useState<number | null>(null);
  const [savingMeal, setSavingMeal] = useState(false);
  const [toast, setToast] = useState<string | null>(notice);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [night, setNight] = useState(false);
  // Carte « prochain palier » repliée par défaut ; le choix est retenu sur l'appareil.
  const [goalOpen, setGoalOpen] = useState(false);
  useEffect(() => { try { setGoalOpen(localStorage.getItem('mito:goalOpen') === '1'); } catch { /* stockage indisponible */ } }, []);
  // Détails du haut (ressources, état de la semaine, dernier événement) repliables d'un toucher sur la carte Mitopolis.
  const [hudOpen, setHudOpen] = useState(true);
  useEffect(() => { try { setHudOpen(localStorage.getItem('mito:hudOpen') !== '0'); } catch { /* stockage indisponible */ } }, []);
  const toggleHud = () => setHudOpen((o) => { try { localStorage.setItem('mito:hudOpen', o ? '0' : '1'); } catch { /* idem */ } return !o; });
  const toggleGoal = () => setGoalOpen((o) => { try { localStorage.setItem('mito:goalOpen', o ? '0' : '1'); } catch { /* idem */ } return !o; });
  const s = game.state;
  const cfg = ERA_CONFIG[s.era];

  useEffect(() => {
    const h = new Date().getHours();
    setNight(h >= 21 || h < 7);
  }, []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const today = s.today;
  const dimAff = Boolean(today?.events.some((e) => e.tone === 'warn'));
  const scene = useMemo(() => buildScene({
    era: s.era, night, build, plots: cfg.plots, tag: cfg.tag, dimAff, fogDocks: !(today?.bricks),
    placed: s.placed.map((p) => ({ ...p, height: ERA_CONFIG.flatMap((e) => e.cards).find((c) => c.name === p.name)?.height ?? 40 })),
  }), [s, night, build, cfg, dimAff, today]);
  const cards = useMemo(() => s.cards.map((c) => ({ ...c, thumb: thumb(c.kind, c.height, night) })), [s.cards, night]);

  async function syncNow() {
    setBusy(true);
    try {
      const res = await fetch('/api/sync', { method: 'POST' });
      const j = await res.json();
      if (j.game) setGame(j.game);
      setToast(j.ok ? `Ville mise à jour · ${j.days} jours` : (j.log?.join(' · ') ?? 'Synchro impossible'));
    } catch {
      setToast('Synchro impossible');
    } finally {
      setBusy(false);
    }
  }

  async function importMeals(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImporting(true);
    try {
      const res = await fetch('/api/meals/import', { method: 'POST', headers: { 'Content-Type': 'text/csv' }, body: await file.text() });
      const j = await res.json();
      if (j.game) setGame(j.game);
      setToast(j.ok ? (j.added + j.updated + j.removed ? `Repas importés · ${j.added} nouveau${j.added > 1 ? 'x' : ''}${j.updated ? `, ${j.updated} modifié${j.updated > 1 ? 's' : ''}` : ''}` : 'Rien de nouveau dans cet export') : (j.message ?? 'Import impossible'));
    } catch {
      setToast('Import impossible');
    } finally {
      setImporting(false);
    }
  }

  function openManual(date = localDay()) {
    const known = game.meals.days?.[date];
    const v = (x?: number) => (x == null ? '' : String(x));
    setMealForm({ date, kcal: v(known?.kcal), proteinG: v(known?.proteinG), carbsG: v(known?.carbsG), fatG: v(known?.fatG), fiberG: v(known?.fiberG), source: 'manuel' });
    setOcrPct(null);
    setSheet('meal');
  }

  async function readCapture(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setMealForm(null);
    setOcrPct(0);
    setSheet('meal');
    try {
      const { readFoodvisorScreenshot } = await import('@/lib/ocr/foodvisor-read');
      const r = await readFoodvisorScreenshot(file, setOcrPct);
      const v = (x?: number) => (x == null ? '' : String(x));
      const missing = (['proteinG', 'carbsG', 'fatG', 'fiberG'] as const).filter((k) => r[k] == null);
      const notes = [
        missing.length ? `Non lu : ${missing.map((k) => ({ proteinG: 'protéines', carbsG: 'glucides', fatG: 'lipides', fiberG: 'fibres' })[k]).join(', ')}. Complète à la main.` : '',
        r.kcalEstimated ? 'Calories non lues : estimées à partir des macros.' : '',
      ].filter(Boolean);
      setMealForm({ date: r.day === 'yesterday' ? localDay(-1) : localDay(), kcal: v(r.kcal), proteinG: v(r.proteinG), carbsG: v(r.carbsG), fatG: v(r.fatG), fiberG: v(r.fiberG), source: 'capture', note: notes.join(' ') || 'Vérifie les chiffres avant d’enregistrer.' });
    } catch {
      setMealForm({ date: localDay(), kcal: '', proteinG: '', carbsG: '', fatG: '', fiberG: '', source: 'manuel', note: 'Lecture de la capture impossible. Saisis les chiffres à la main.' });
    } finally {
      setOcrPct(null);
    }
  }

  async function saveMeal() {
    if (!mealForm) return;
    setSavingMeal(true);
    try {
      const body = { date: mealForm.date, source: mealForm.source, ...Object.fromEntries((['kcal', 'proteinG', 'carbsG', 'fatG', 'fiberG'] as const).map((k) => [k, Number(mealForm[k].replace(',', '.') || 0)])) };
      const res = await fetch('/api/meals/day', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const j = await res.json();
      if (j.game) setGame(j.game);
      if (j.ok) {
        const d = j.game?.state?.feed?.find((e: { day: string; tag: string }) => e.day === mealForm.date && e.tag === 'ASSIETTE');
        setToast(`Assiette du ${new Date(mealForm.date + 'T12:00:00').toLocaleDateString('fr-FR')} enregistrée${d ? ` · ${d.effect}` : ''}`);
        setSheet(null);
        setMealForm(null);
      } else setToast(j.message ?? 'Enregistrement impossible');
    } catch {
      setToast('Enregistrement impossible');
    } finally {
      setSavingMeal(false);
    }
  }

  async function place(plot: [number, number]) {
    const card = s.cards[sel];
    if (!card) return;
    const res = await fetch('/api/build', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ plot, name: card.name }) });
    const j = await res.json();
    if (j.game) { setGame(j.game); setToast(`${card.name} en chantier · fini après ta prochaine nuit`); }
    else setToast(j.error ?? 'Construction impossible');
  }

  const latest = s.feed[0];
  // Libellé court de la pastille repliée : « Métropole », ou le nom de la merveille.
  const goalShort = s.goal.kicker.includes('·')
    ? (([w]) => w.charAt(0) + w.slice(1).toLowerCase())([s.goal.kicker.split('·').pop()!.trim()])
    : s.goal.title;
  const canPlace = build && s.cards[sel]?.affordable;
  const navBtn = (label: string, icon: string, active: boolean, onClick: () => void) => (
    <button type="button" onClick={onClick} style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, minWidth: 56, minHeight: 44, justifyContent: 'center', fontSize: 11, fontWeight: 700, color: active ? '#E9C46A' : 'rgba(255,255,255,.78)' }}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={icon} /></svg>
      {label}
    </button>
  );

  return (
    <main style={{ position: 'relative', height: '100dvh', overflow: 'hidden', background: night ? 'linear-gradient(180deg,#0A1A38 0%,#0F2A52 45%,#091630 100%)' : 'linear-gradient(180deg,#2488BD 0%,#2E9CCB 42%,#1D76AC 100%)' }}>
      <CityScene scene={scene} night={night} raid={s.raid} dome={s.shield && night} build={Boolean(canPlace)} onPlot={place} />

      {/* HUD haut */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 0, zIndex: 3, padding: 'max(12px, env(safe-area-inset-top)) 12px 0', display: 'flex', flexDirection: 'column', gap: 8, maxWidth: 480, margin: '0 auto' }}>
        <button type="button" onClick={toggleHud} aria-expanded={hudOpen} aria-label={hudOpen ? 'Replier les ressources et les infos du haut' : 'Afficher les ressources et les infos du haut'} className="panel" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, borderRadius: 18, padding: '8px 12px 8px 8px', color: 'inherit', font: 'inherit', textAlign: 'left', cursor: 'pointer', width: '100%' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 44, height: 44, borderRadius: '50%', background: 'linear-gradient(145deg,#F8E2A0,#B8862B)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <div className="display" style={{ width: 36, height: 36, borderRadius: '50%', background: '#0C1830', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 15, color: '#F6DFA0' }}>{s.level}</div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className="display" style={{ fontSize: 16 }}>Mitopolis</span>
                <span style={{ display: 'flex', gap: 3 }}>{ERAS.map((_, n) => <span key={n} style={{ width: 6, height: 6, borderRadius: '50%', background: n <= s.era ? '#E9C46A' : 'rgba(255,255,255,.22)' }} />)}</span>
              </div>
              <span className="muted" style={{ fontSize: 11, fontWeight: 600 }}>Ère {s.era + 1} · {s.eraName} · niveau {s.level}</span>
              <div style={{ width: 136, height: 3, borderRadius: 2, background: 'rgba(255,255,255,.18)' }}><div style={{ width: `${Math.min(100, Math.round((s.xpIntoLevel / Math.max(1, s.xpForLevel)) * 100))}%`, height: '100%', borderRadius: 2, background: '#E9C46A' }} /></div>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 2 }}>
            <span className="display" style={{ fontSize: 16 }}>{fmt(s.population)}</span>
            <span className="muted" style={{ fontSize: 11, fontWeight: 600 }}>habitants</span>
          </div>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,.6)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: 'none', transform: hudOpen ? 'rotate(180deg)' : 'none', transition: 'transform .2s' }}><path d="M6 9l6 6 6-6" /></svg>
          </div>
        </button>

        {hudOpen ? (<>
        <div className="panel" style={{ display: 'grid', gridTemplateColumns: 'repeat(4,minmax(0,1fr))', borderRadius: 14, padding: '8px 2px' }}>
          {[
            [fmt(s.resources.energy), 'Énergie', '#F5B83D', ICON.energy],
            [fmt(s.resources.bricks), 'Briques', '#F0866A', ICON.brick],
            [fmt(s.resources.steel), 'Acier', '#A9BDD0', ICON.steel],
            [`${s.workers.free}/${s.workers.total}`, 'Ouvriers', '#6CB8F5', ICON.work],
          ].map(([v, l, c, ic], i) => (
            <div key={l} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7, borderLeft: i ? '1px solid rgba(255,255,255,.12)' : 0 }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={ic} /></svg>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <span className="display" style={{ fontSize: 14, lineHeight: 1.1 }}>{v}</span>
                <span className="muted" style={{ fontSize: 11, fontWeight: 600, lineHeight: 1.1 }}>{l}</span>
              </div>
            </div>
          ))}
        </div>

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <span className="panel" style={{ display: 'flex', alignItems: 'center', gap: 6, borderRadius: 999, padding: '4px 10px', fontSize: 12, fontWeight: 700 }}>
            <span style={{ width: 7, height: 7, borderRadius: '50%', background: BAND[s.weekBand] }} />Semaine · {s.weekBand}
          </span>
          {s.raid ? <span className="panel" style={{ borderRadius: 999, padding: '4px 10px', fontSize: 12, fontWeight: 700, color: '#C9A7FF' }}>Smog {s.smog}</span> : null}
          {s.shield ? <span className="panel" style={{ borderRadius: 999, padding: '4px 10px', fontSize: 12, fontWeight: 700, color: '#8FD0FF' }}>Bouclier levé</span> : null}
          <label className="panel" style={{ borderRadius: 999, padding: '4px 10px', fontSize: 12, fontWeight: 700, color: '#F6DFA0', cursor: 'pointer' }}>
            + Assiette
            <input type="file" accept="image/*" onChange={readCapture} style={{ display: 'none' }} aria-label="Lire une capture Foodvisor" />
          </label>
          {game.mode === 'demo' ? <button type="button" onClick={() => setSheet('settings')} className="panel" style={{ borderRadius: 999, padding: '4px 10px', fontSize: 12, fontWeight: 700, color: '#E9C46A', cursor: 'pointer' }}>Mode démo · connecter Oura</button> : null}
        </div>

        {latest ? (
          <div key={latest.day + latest.title} className="panel rise" style={{ display: 'flex', alignItems: 'center', gap: 10, borderRadius: 14, padding: '8px 12px 8px 8px', alignSelf: 'flex-start' }}>
            <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: '.08em', color: '#0C1830', background: '#E9C46A', borderRadius: 8, padding: '5px 8px' }}>{latest.tag}</span>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <span style={{ fontSize: 12, fontWeight: 600, color: 'rgba(255,255,255,.8)' }}>{latest.title}</span>
              <span className="display" style={{ fontSize: 14, color: TONE[latest.tone] }}>{latest.effect}</span>
            </div>
          </div>
        ) : null}
        </>) : null}
      </div>

      {/* HUD bas */}
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 3, padding: '0 12px max(12px, env(safe-area-inset-bottom))', display: 'flex', flexDirection: 'column', gap: 8, maxWidth: 480, margin: '0 auto' }}>
        {toast ? <div role="status" className="panel rise" style={{ alignSelf: 'center', borderRadius: 999, padding: '8px 14px', fontSize: 13, fontWeight: 700 }}>{toast}</div> : null}
        {build ? (
          <div className="panel rise" style={{ display: 'flex', flexDirection: 'column', gap: 10, borderRadius: 18, padding: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="kicker">CHANTIER</span>
              <span style={{ fontSize: 11, fontWeight: 700, color: '#9CCBF5', background: 'rgba(108,184,245,.14)', border: '1px solid rgba(108,184,245,.35)', borderRadius: 999, padding: '2px 9px' }}>Ouvriers libres {s.workers.free}/{s.workers.total}</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: 8 }}>
              {cards.map((c, n) => (
                <button key={c.name} type="button" onClick={() => setSel(n)} aria-pressed={n === sel}
                  style={{ border: `1.5px solid ${n === sel ? '#E9C46A' : 'rgba(255,255,255,.16)'}`, background: n === sel ? 'rgba(233,196,106,.12)' : 'rgba(255,255,255,.04)', opacity: c.affordable ? 1 : 0.45, borderRadius: 14, padding: '6px 4px 8px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, cursor: 'pointer', color: '#fff' }}>
                  <div style={{ position: 'relative', width: 64, height: 64 }}>
                    <svg width="64" height="64" style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }} aria-hidden="true">
                      <path d={c.thumb.tile} fill={night ? '#283556' : 'rgba(218,213,200,.9)'} />
                      {c.thumb.parts.map((b: any, i: number) => <PartG key={i} b={b} />)}
                    </svg>
                  </div>
                  <span style={{ fontSize: 12, fontWeight: 700 }}>{c.name}</span>
                  <span style={{ display: 'flex', gap: 7, fontSize: 11, fontWeight: 700 }}>
                    {([[c.energy, '#F5B83D'], [c.bricks, '#F0866A'], [c.steel, '#A9BDD0']] as [number, string][]).filter(([v]) => v > 0).map(([v, col]) => (
                      <span key={col} style={{ display: 'flex', alignItems: 'center', gap: 3 }}><span style={{ width: 7, height: 7, borderRadius: '50%', background: col }} />{v}</span>
                    ))}
                  </span>
                </button>
              ))}
            </div>
            <span className="muted" style={{ fontSize: 12, fontWeight: 600, lineHeight: 1.35 }}>
              {s.workers.free <= 0 ? 'Tous tes ouvriers sont occupés. Une bonne nuit les libère et termine les chantiers.'
                : !s.cards[sel]?.affordable ? 'Pas assez de ressources pour ce bâtiment : une séance en rapporte.'
                  : !s.plotsFree.length ? 'Plus de parcelle libre à cette ère. Monte de niveau pour débloquer la suite.'
                    : 'Choisis un bâtiment, puis une parcelle. Tes ouvriers terminent le chantier pendant ta nuit.'}
            </span>
          </div>
        ) : (
          goalOpen ? (
            <button type="button" onClick={toggleGoal} aria-expanded="true" aria-label="Replier le prochain palier" className="panel rise" style={{ display: 'flex', alignItems: 'center', gap: 12, borderRadius: 18, padding: '12px 14px', textAlign: 'left', color: 'inherit', font: 'inherit', cursor: 'pointer', width: '100%' }}>
              <div style={{ flex: 'none', width: 42, height: 42, borderRadius: 12, background: 'rgba(233,196,106,.14)', border: '1px solid rgba(233,196,106,.45)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#E9C46A" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={s.era < 3 ? ICON.flag : ICON.tower} /></svg>
              </div>
              <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span className="kicker">{s.goal.kicker}</span>
                <span className="display" style={{ fontSize: 15 }}>{s.goal.title}</span>
                <div style={{ height: 4, borderRadius: 2, background: 'rgba(255,255,255,.16)' }}><div style={{ width: `${s.goal.pct}%`, height: '100%', borderRadius: 2, background: '#E9C46A' }} /></div>
                <span className="muted" style={{ fontSize: 12, fontWeight: 600 }}>{s.goal.sub}</span>
              </div>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,.6)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: 'none', alignSelf: 'flex-start' }}><path d="M6 9l6 6 6-6" /></svg>
            </button>
          ) : (
            <button type="button" onClick={toggleGoal} aria-expanded="false" aria-label={`Prochain palier : ${s.goal.title}. Afficher le détail`} className="panel" style={{ alignSelf: 'flex-end', display: 'flex', alignItems: 'center', gap: 8, borderRadius: 999, padding: '7px 12px 7px 10px', color: 'inherit', font: 'inherit', cursor: 'pointer', maxWidth: '100%' }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#E9C46A" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true" style={{ flex: 'none' }}><path d={s.era < 3 ? ICON.flag : ICON.tower} /></svg>
              <span style={{ fontSize: 12, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{goalShort}</span>
              <span style={{ flex: 'none', fontSize: 12, fontWeight: 700, color: '#E9C46A' }}>{s.goal.pct} %</span>
              <span style={{ flex: 'none', width: 44, height: 4, borderRadius: 2, background: 'rgba(255,255,255,.16)' }}><span style={{ display: 'block', width: `${s.goal.pct}%`, height: '100%', borderRadius: 2, background: '#E9C46A' }} /></span>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,.6)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: 'none' }}><path d="M6 15l6-6 6 6" /></svg>
            </button>
          )
        )}
        <nav className="panel" style={{ display: 'flex', justifyContent: 'space-around', alignItems: 'center', borderRadius: 22, padding: '8px 6px' }}>
          {navBtn('Ville', 'M3 20h18M5 20V10l5-3v13M10 20V5l6 3v12M16 20v-7l3 2v5', !build && !sheet, () => { setBuild(false); setSheet(null); })}
          {navBtn('Bâtir', 'M4 20l9-9M11 5l8 8-3 3-8-8z', build, () => { setBuild(!build); setSheet(null); })}
          <button type="button" onClick={syncNow} disabled={busy} aria-label="Synchroniser Oura et Garmin"
            style={{ width: 54, height: 54, borderRadius: '50%', border: 0, background: 'linear-gradient(145deg,#F8E2A0,#C8962E)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 6px 16px rgba(0,0,0,.4)', cursor: 'pointer' }}>
            <svg className={busy ? 'spin' : undefined} width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#0C1830" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 00-14.9-4M4 4v4h4M4 13a8 8 0 0014.9 4M20 20v-4h-4" /></svg>
          </button>
          {navBtn('Journal', 'M6 4h12v16H6zM9 8h6M9 12h6M9 16h4', sheet === 'journal', () => setSheet(sheet === 'journal' ? null : 'journal'))}
          {navBtn('Réglages', 'M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z', sheet === 'settings', () => setSheet(sheet === 'settings' ? null : 'settings'))}
        </nav>
      </div>

      {sheet ? (
        <div role="dialog" aria-label={sheet === 'journal' ? 'Journal' : sheet === 'meal' ? 'Assiette du jour' : 'Réglages'} style={{ position: 'absolute', inset: 0, zIndex: 5, background: 'rgba(4,10,24,.55)', display: 'flex', alignItems: 'flex-end' }} onClick={() => setSheet(null)}>
          <div className="panel rise" onClick={(e) => e.stopPropagation()} style={{ width: '100%', maxWidth: 480, margin: '0 auto', borderRadius: '22px 22px 0 0', padding: '18px 16px max(18px, env(safe-area-inset-bottom))', maxHeight: '75dvh', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 12, background: 'rgba(9,18,34,.97)' }}>
            {sheet === 'meal' ? (
              <>
                <span className="kicker">ASSIETTE DU JOUR</span>
                {ocrPct != null || !mealForm ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '8px 0' }}>
                    <span style={{ fontSize: 14, fontWeight: 700 }}>Lecture de la capture… {ocrPct ?? 0} %</span>
                    <div style={{ height: 4, borderRadius: 2, background: 'rgba(255,255,255,.16)' }}><div style={{ width: `${ocrPct ?? 0}%`, height: '100%', borderRadius: 2, background: '#E9C46A', transition: 'width .3s' }} /></div>
                    <span className="muted" style={{ fontSize: 12 }}>L’image est lue sur ton téléphone, elle n’est envoyée nulle part.</span>
                  </div>
                ) : (
                  <form onSubmit={(e) => { e.preventDefault(); saveMeal(); }} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {mealForm.note ? <span className="muted" style={{ fontSize: 12, lineHeight: 1.4 }}>{mealForm.note}</span> : null}
                    <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, fontSize: 14, fontWeight: 700 }}>
                      Date
                      <input type="date" value={mealForm.date} max={localDay()} onChange={(e) => setMealForm({ ...mealForm, date: e.target.value })} required style={{ minHeight: 40, borderRadius: 10, border: '1px solid rgba(255,255,255,.2)', background: 'rgba(255,255,255,.06)', color: '#fff', padding: '0 10px', font: 'inherit' }} />
                    </label>
                    {([['kcal', 'Calories', 'kcal', game.nutrition.kcal], ['proteinG', 'Protéines', 'g', game.nutrition.proteinG], ['carbsG', 'Glucides', 'g', game.nutrition.carbsG], ['fatG', 'Lipides', 'g', game.nutrition.fatG], ['fiberG', 'Fibres', 'g', game.nutrition.fiberG]] as const).map(([k, label, unit, target]) => (
                      <label key={k} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, fontSize: 14, fontWeight: 700 }}>
                        <span>{label} <span className="muted" style={{ fontWeight: 600, fontSize: 12 }}>/ {target} {unit}</span></span>
                        <input inputMode="decimal" value={mealForm[k]} onChange={(e) => setMealForm({ ...mealForm, [k]: e.target.value.replace(/[^0-9.,]/g, '') })} required placeholder="0" style={{ width: 96, minHeight: 40, borderRadius: 10, border: '1px solid rgba(255,255,255,.2)', background: 'rgba(255,255,255,.06)', color: '#fff', padding: '0 10px', font: 'inherit', fontSize: 16, textAlign: 'right' }} />
                      </label>
                    ))}
                    <button type="submit" disabled={savingMeal} style={{ minHeight: 44, borderRadius: 12, border: 0, background: 'linear-gradient(145deg,#F8E2A0,#C8962E)', color: '#0C1830', fontWeight: 800, cursor: 'pointer', opacity: savingMeal ? 0.6 : 1 }}>{savingMeal ? 'Enregistrement…' : 'Enregistrer'}</button>
                    <button type="button" onClick={() => { setSheet(null); setMealForm(null); }} style={{ minHeight: 40, borderRadius: 12, border: '1px solid rgba(255,255,255,.2)', background: 'transparent', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>Annuler</button>
                  </form>
                )}
              </>
            ) : sheet === 'journal' ? (
              <>
                <span className="kicker">JOURNAL DE LA VILLE</span>
                {s.feed.length ? s.feed.map((e, i) => (
                  <div key={i} style={{ display: 'flex', gap: 10, alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,.08)', paddingBottom: 10 }}>
                    <span style={{ flex: 'none', fontSize: 10, fontWeight: 800, letterSpacing: '.06em', color: '#0C1830', background: '#E9C46A', borderRadius: 6, padding: '3px 6px' }}>{e.tag}</span>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                      <span className="muted" style={{ fontSize: 12, fontWeight: 600 }}>{e.day} · {e.title}</span>
                      <span style={{ fontSize: 14, fontWeight: 700, color: TONE[e.tone] }}>{e.effect}</span>
                    </div>
                  </div>
                )) : <span className="muted" style={{ fontSize: 13 }}>Rien pour l’instant. Synchronise tes montres.</span>}
              </>
            ) : (
              <>
                <span className="kicker">SOURCES</span>
                <Row label="Oura" value={game.sources.oura ? 'Connecté' : game.sources.ouraReady ? 'Prêt à connecter' : 'App OAuth à configurer'} ok={game.sources.oura} />
                {game.sources.ouraReady ? <a href="/api/oura/connect" style={{ minHeight: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 12, background: 'linear-gradient(145deg,#F8E2A0,#C8962E)', color: '#0C1830', fontWeight: 800, textDecoration: 'none' }}>{game.sources.oura ? 'Reconnecter Oura' : 'Connecter Oura'}</a> : null}
                <Row label="Garmin" value={game.sources.garmin ? 'Clé configurée' : 'Clé à ajouter (GARMIN_API_KEY)'} ok={game.sources.garmin} />
                <Row label="Stockage" value={game.persistent ? 'Upstash Redis' : 'Mémoire (rien n’est conservé)'} ok={game.persistent} />
                <Row label="Dernière synchro" value={game.lastSync ? new Date(game.lastSync).toLocaleString('fr-FR') : 'Jamais'} ok={Boolean(game.lastSync)} />
                <Row label="Données" value={game.mode === 'demo' ? 'Exemple (60 jours simulés)' : 'Tes vraies données'} ok={game.mode === 'live'} />
                <span className="kicker" style={{ marginTop: 6 }}>REPAS</span>
                <Row label="Foodvisor" value={game.meals.count ? `${game.meals.count} repas · import du ${new Date(game.meals.lastImport ?? '').toLocaleDateString('fr-FR')}` : 'Aucun export importé'} ok={game.meals.count > 0} />
                <label style={{ minHeight: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 12, background: 'linear-gradient(145deg,#F8E2A0,#C8962E)', color: '#0C1830', fontWeight: 800, cursor: 'pointer' }}>
                  Lire une capture Foodvisor
                  <input type="file" accept="image/*" onChange={readCapture} style={{ display: 'none' }} />
                </label>
                <button type="button" onClick={() => openManual()} style={{ minHeight: 44, borderRadius: 12, border: '1px solid rgba(255,255,255,.25)', background: 'transparent', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>Saisir à la main</button>
                <label style={{ minHeight: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 12, border: '1px solid rgba(233,196,106,.6)', color: '#F6DFA0', fontWeight: 800, cursor: importing ? 'wait' : 'pointer', opacity: importing ? 0.6 : 1 }}>
                  {importing ? 'Import en cours…' : 'Importer un export Foodvisor (.csv)'}
                  <input type="file" accept=".csv,text/csv,text/comma-separated-values" onChange={importMeals} disabled={importing} style={{ display: 'none' }} />
                </label>
                <Row label="Objectifs" value={`${game.nutrition.kcal} kcal · P ${game.nutrition.proteinG} · G ${game.nutrition.carbsG} · L ${game.nutrition.fatG} · F ${game.nutrition.fiberG} g`} ok />
                <span className="muted" style={{ fontSize: 12, lineHeight: 1.4 }}>Une capture de ton écran Journal Foodvisor remplace les totaux de la journée ; refais-en une le soir si tu as mangé depuis. Un export complet fait foi pour les jours qu’il contient : seuls les repas nouveaux ou modifiés sont pris en compte. Ton assiette du jour donne jusqu’à 10 briques : protéines et fibres (atteindre la cible), glucides, lipides et calories (rester proche de la cible, ni trop ni trop peu).</span>
                <span className="kicker" style={{ marginTop: 6 }}>JOURNAL DE SYNCHRO</span>
                {game.syncLog.length ? game.syncLog.map((l, i) => (
                  <p key={i} className="muted" style={{ margin: 0, fontSize: 12, lineHeight: 1.4, wordBreak: 'break-word' }}>{l}</p>
                )) : <span className="muted" style={{ fontSize: 12 }}>Aucune synchro pour l’instant.</span>}
                <form method="post" action="/api/logout"><button type="submit" style={{ width: '100%', minHeight: 44, borderRadius: 12, border: '1px solid rgba(255,255,255,.2)', background: 'transparent', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>Se déconnecter</button></form>
              </>
            )}
          </div>
        </div>
      ) : null}
    </main>
  );
}

function Row({ label, value, ok }: { label: string; value: string; ok: boolean }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, fontSize: 14 }}>
      <span style={{ fontWeight: 700 }}>{label}</span>
      <span style={{ display: 'flex', alignItems: 'center', gap: 6, color: ok ? '#8FE3A4' : 'rgba(255,255,255,.74)', fontWeight: 600, textAlign: 'right' }}>
        <span style={{ width: 7, height: 7, borderRadius: '50%', background: ok ? '#8FE3A4' : 'rgba(255,255,255,.35)' }} />{value}
      </span>
    </div>
  );
}

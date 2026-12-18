'use client';

import { SVG_DEFS } from '@/lib/render/world';

type Part = Record<string, any>;
type Scene = {
  parts: Part[];
  g: Record<string, string>;
  locks: { x: number; y: number; text: string; warn?: boolean }[];
  tag: { x: number; y: number; text: string };
  plotPos: { plot: [number, number]; x: number; y: number }[];
  cars: boolean;
  docks: { x: number; y: number };
  fogDocks: boolean;
};

/** Un bâtiment, dessiné comme un groupe à l'intérieur d'une image SVG partagée. */
export function PartG({ b }: { b: Part }) {
  return (
    <g className={b.cls || undefined}>
      {b.l ? <path d={b.l} fill={b.lf} /> : null}
      {b.r ? <path d={b.r} fill={b.rf} /> : null}
      {b.w1 ? <path d={b.w1} fill={b.w1f} /> : null}
      {b.w2 ? <path d={b.w2} fill={b.w2f} /> : null}
      {b.lit ? <path d={b.lit} fill={b.litf} /> : null}
      {b.t ? <path d={b.t} fill={b.tf} /> : null}
      {b.t2 ? <path d={b.t2} fill={b.t2f} /> : null}
      {b.ac ? <path d={b.ac} fill={b.acf} /> : null}
      {b.ac2 ? <path d={b.ac2} fill={b.ac2f} /> : null}
      {b.ln ? <path d={b.ln} fill="none" stroke={b.lns} strokeWidth={b.lnw} strokeLinecap="round" /> : null}
      {b.gr ? <circle className={b.gcls || undefined} cx={b.gx} cy={b.gy} r={b.gr} fill={b.gf} /> : null}
    </g>
  );
}

const Boat = ({ x, y }: { x: number; y: number }) => (
  <svg className="drift" width="46" height="20" viewBox="0 0 46 20" style={{ position: 'absolute', left: x, top: y }} aria-hidden="true">
    <path d="M2 14c8-5 20-6 30-2" fill="none" stroke="rgba(255,255,255,.45)" strokeWidth="1.2" strokeLinecap="round" />
    <path d="M28 8l12 2-3 5-11-1z" fill="#FFFFFF" /><path d="M31 6l5 1-1 2-5-1z" fill="#D6E2EC" />
  </svg>
);

export default function CityScene({ scene, night, raid, dome, build, onPlot }: { scene: Scene; night: boolean; raid: boolean; dome: boolean; build: boolean; onPlot: (p: [number, number]) => void }) {
  const g = scene.g;
  const car = (cls: string, left: number, top: number, bg: string, extra: React.CSSProperties = {}) => (
    <div className={cls} style={{ position: 'absolute', left, top, width: 7, height: 4, borderRadius: 2, background: bg, boxShadow: '0 1px 0 rgba(0,0,0,.35)', ...extra }} />
  );
  return (
    <div style={{ position: 'absolute', left: '50%', top: 0, width: 390, height: 844, marginLeft: -195 }}>
      <svg width="390" height="844" style={{ position: 'absolute', left: 0, top: 0 }} aria-hidden="true">
        <defs dangerouslySetInnerHTML={{ __html: SVG_DEFS }} />
        <path d={g.waves} fill="none" stroke={g.wavesS} strokeWidth="1" strokeLinecap="round" />
        <path d={g.foam} fill="none" stroke={g.foamS} strokeWidth="3" strokeLinejoin="round" />
        <path d={g.quayL} fill={g.quayLf} />
        <path d={g.quayR} fill={g.quayRf} />
        <path d={g.land} fill={g.landF} />
        {g.forest ? <path d={g.forest} fill={g.forestF} /> : null}
        {g.grass ? <path d={g.grass} fill={g.grassF} /> : null}
        {g.dock ? <path d={g.dock} fill={g.dockF} /> : null}
        {g.plaza ? <path d={g.plaza} fill={g.plazaF} /> : null}
        {g.ring ? <path d={g.ring} fill={g.ringF} stroke={g.ringS} strokeWidth="1" /> : null}
        {g.roads ? <path d={g.roads} fill={g.roadF} /> : null}
        {g.lanes ? <path d={g.lanes} fill="none" stroke={g.laneS} strokeWidth="1" strokeDasharray="5 6" /> : null}
        {g.water ? <path d={g.water} fill={g.waterF} /> : null}
        {g.shadow ? <path d={g.shadow} fill="rgba(10,26,46,.24)" /> : null}
        {g.halo ? <path d={g.halo} fill="rgba(255,214,130,.16)" /> : null}
        {g.lamps ? <path d={g.lamps} fill="#FFD98A" /> : null}
        {scene.parts.map((b, n) => <PartG key={n} b={b} />)}
      </svg>
      {scene.cars ? (
        <>
          {car('carA', 258, 331, '#F4F6F8')}
          {car('carA', 377, 390, '#F2B233', { animationDirection: 'reverse', animationDelay: '-6s' })}
          {car('carB', 118, 334, '#F4F6F8', { animationDelay: '-9s' })}
          {car('carB', 13, 387, '#FFE9B0', { animationDirection: 'reverse', animationDelay: '-3s' })}
        </>
      ) : null}
      <Boat x={44} y={602} />
      <Boat x={322} y={214} />
      <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', background: 'linear-gradient(180deg,rgba(5,12,28,.42) 0%,rgba(5,12,28,0) 24%,rgba(5,12,28,0) 66%,rgba(5,12,28,.55) 100%)' }} />

      {scene.fogDocks ? (
        <div className="drift" style={{ position: 'absolute', left: scene.docks.x, top: scene.docks.y, width: 160, height: 96, pointerEvents: 'none' }}>
          {[[0, 34, 70, 46], [36, 12, 84, 60], [92, 32, 66, 48], [24, 52, 110, 40]].map(([l, t, w, h], i) => (
            <div key={i} style={{ position: 'absolute', left: l, top: t, width: w, height: h, borderRadius: '50%', background: 'rgba(240,245,249,.95)' }} />
          ))}
          <div style={{ position: 'absolute', left: 0, right: 0, top: 38, display: 'flex', justifyContent: 'center' }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: '#0C1830', background: 'rgba(255,255,255,.92)', border: '1px solid rgba(12,24,48,.25)', borderRadius: 999, padding: '3px 9px', whiteSpace: 'nowrap' }}>Docks · repas à saisir</span>
          </div>
        </div>
      ) : null}
      {raid ? (
        <>
          <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', background: 'linear-gradient(200deg,rgba(60,40,90,.12) 0%,rgba(80,50,110,.38) 55%,rgba(60,35,90,.55) 100%)' }} />
          <div className="roll" style={{ position: 'absolute', left: 150, top: 470, width: 300, height: 170, pointerEvents: 'none' }}>
            {[[20, 40, 120, 80, .8], [90, 10, 150, 100, .85], [170, 50, 130, 90, .8], [0, 90, 200, 70, .85], [110, 110, 190, 60, .85]].map(([l, t, w, h, o], i) => (
              <div key={i} style={{ position: 'absolute', left: l, top: t, width: w, height: h, borderRadius: '50%', background: `rgba(104,82,136,${o})` }} />
            ))}
          </div>
        </>
      ) : null}
      {dome ? <div className="rise" style={{ position: 'absolute', left: -30, top: 190, width: 450, height: 400, borderRadius: '50%', pointerEvents: 'none', border: '2px solid rgba(160,230,255,.85)', background: 'radial-gradient(ellipse at 50% 40%,rgba(140,220,255,.06),rgba(140,220,255,.16))', boxShadow: '0 0 30px rgba(120,210,255,.35)' }} /> : null}

      {scene.locks.map((k, i) => (
        <div key={i} style={{ position: 'absolute', left: k.x, top: k.y, width: 140, display: 'flex', justifyContent: 'center', pointerEvents: 'none' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11, fontWeight: 700, color: k.warn ? '#F5C26B' : '#E9C46A', background: 'rgba(9,18,34,.78)', border: '1px solid rgba(233,196,106,.6)', borderRadius: 999, padding: '3px 9px 3px 7px', whiteSpace: 'nowrap' }}>
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 018 0v3" /></svg>
            {k.text}
          </span>
        </div>
      ))}
      {!build && !night ? (
        <div style={{ position: 'absolute', left: scene.tag.x, top: scene.tag.y, width: 240, display: 'flex', flexDirection: 'column', alignItems: 'center', pointerEvents: 'none' }}>
          <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: '.04em', background: 'rgba(9,18,34,.82)', border: '1px solid rgba(233,196,106,.6)', borderRadius: 999, padding: '3px 10px', whiteSpace: 'nowrap' }}>{scene.tag.text}</span>
          <span style={{ width: 1, height: 16, background: 'rgba(233,196,106,.8)' }} />
        </div>
      ) : null}
      {build ? scene.plotPos.map((p) => (
        <button key={p.plot.join(',')} type="button" className="pulse" onClick={() => onPlot(p.plot)} aria-label="Construire sur cette parcelle"
          style={{ position: 'absolute', left: p.x, top: p.y, width: 40, height: 40, borderRadius: '50%', border: '1.5px dashed #E9C46A', background: 'rgba(9,18,34,.82)', padding: 0, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#E9C46A" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
        </button>
      )) : null}
    </div>
  );
}

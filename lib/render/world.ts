// @ts-nocheck
// Rendu isométrique de Mitopolis, repris du canevas de design. Tout est tracé en chemins SVG.

export const N = 9;
const DERA = [[2, 1, 3], [2, 0, 1], [3, 2, 3]];
const BR = [[0, 2], [3, 6], [7, 9]];
const band = (x) => (x < 2 ? 0 : x < 6 ? 1 : 2);
const isRoad = (x) => x === 2 || x === 6;
export const ICON = {
  energy: 'M13 2L5 13h6l-1 9 8-12h-6z', brick: 'M3 6h18v12H3zM3 12h18M12 6v6M8 12v6M16 12v6', steel: 'M6 4h12M6 20h12M12 4v16', work: 'M5 15a7 7 0 0114 0M3 15h18v3H3z',
  flag: 'M6 21V4M6 5h11l-2.5 3.5L17 12H6', tower: 'M10 21l1-11h2l1 11zM9 10h6M10 7h4v3h-4zM12 4v3M5 6l3 1M19 6l-3 1M7 21h10'
};
export const r1 = (n) => Math.round(n * 10) / 10;
export const rnd = (a, b, c) => { const x = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453; return x - Math.floor(x); };
export const ell = (cx, cy, rx, ry) => 'M' + r1(cx - rx) + ' ' + r1(cy) + 'a' + r1(rx) + ' ' + r1(ry) + ' 0 1 0 ' + r1(2 * rx) + ' 0a' + r1(rx) + ' ' + r1(ry) + ' 0 1 0 ' + r1(-2 * rx) + ' 0Z';
export const q = (p) => r1(p[0]) + ' ' + r1(p[1]);
export const poly = (ps) => 'M' + ps.map(q).join('L') + 'Z';
const hull = (src) => {
  const pts = src.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const p of pts) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (let k = pts.length - 1; k >= 0; k--) { const p = pts[k]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
};
const cells = (f, cols, rows, mu, mv, pick) => {
  let d = '';
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if (pick && !pick(c, r)) continue;
    const u1 = (c + mu) / cols, u2 = (c + 1 - mu) / cols, v1 = (r + mv) / rows, v2 = (r + 1 - mv) / rows;
    d += poly([f(u1, v1), f(u2, v1), f(u2, v2), f(u1, v2)]);
  }
  return d;
};
const grid = (f, cols, rows) => {
  let d = '';
  for (let c = 1; c < cols; c++) d += 'M' + q(f(c / cols, 0)) + 'L' + q(f(c / cols, 1));
  for (let r = 1; r < rows; r++) d += 'M' + q(f(0, r / rows)) + 'L' + q(f(1, r / rows));
  return d;
};
const mats = (night) => {
  const NL = 'url(#mp-nL) #1C2742', NR = 'url(#mp-nR) #0F172B';
  return night ? {
    energy: { l: NL, r: NR, t: '#1B2439', t2: '#111827', win: 'rgba(0,0,0,.28)', lit: '#FFC861', p: 0.5 },
    glass: { l: NL, r: NR, t: '#1E2A44', t2: '#141D32', win: 'none', lit: '#CFE9FF', p: 0.4, ln: 'rgba(170,205,255,.16)' },
    resi: { l: NL, r: NR, t: '#1D2740', t2: '#141C30', win: 'rgba(0,0,0,.3)', lit: '#FFD98A', p: 0.48 },
    white: { l: NL, r: NR, t: '#222D48', t2: '#172036', win: 'rgba(0,0,0,.3)', lit: '#FFE7B0', p: 0.44 },
    brick: { l: NL, r: NR, t: '#1B2436', t2: '#141B2B', win: 'rgba(0,0,0,.35)', lit: '#FFD98A', p: 0.2 },
    house: { l: NL, r: NR, win: 'rgba(0,0,0,.3)', lit: '#FFD98A', p: 0.55, roof: [['#2E3554', '#1E2338'], ['#2E3554', '#1E2338']] },
    tree: ['#143328', '#1C4636'], wild: ['#10281F', '#173A2C']
  } : {
    energy: { l: 'url(#mp-eL) #46536E', r: 'url(#mp-eR) #232C45', t: '#3B4660', t2: '#262F45', win: 'rgba(8,14,28,.5)', lit: '#FFC861', p: 0.2 },
    glass: { l: 'url(#mp-gL) #7FC0EA', r: 'url(#mp-gR) #346FAE', t: '#D7E7F3', t2: '#A9C0D2', win: 'none', lit: 'rgba(255,255,255,.5)', p: 0.14, ln: 'rgba(255,255,255,.42)' },
    resi: { l: 'url(#mp-rL) #F0E2CB', r: 'url(#mp-rR) #C2A988', t: '#ECE7DD', t2: '#CFC8BA', win: '#52657F', winR: '#3A4B62', lit: '#FFE9B0', p: 0.1 },
    white: { l: 'url(#mp-wL) #F5F8FB', r: 'url(#mp-wR) #B7C4D0', t: '#FFFFFF', t2: '#D8E0E8', win: '#5D728A', winR: '#42546B', lit: '#FFF0C2', p: 0.1 },
    brick: { l: 'url(#mp-bL) #C9735D', r: 'url(#mp-bR) #914837', t: '#A7BAC8', t2: '#8399AA', win: '#5A2E25', winR: '#43211A', lit: '#FFE9B0', p: 0.06 },
    house: { l: 'url(#mp-wL) #F5F8FB', r: 'url(#mp-wR) #B7C4D0', win: '#5D728A', winR: '#42546B', lit: '#FFF0C2', p: 0.08, roof: [['#D9694E', '#A84A36'], ['#7A93AC', '#52697F']] },
    tree: ['#3A8A48', '#66BA5B'], wild: ['#2F6B3B', '#4C8A4F']
  };
};
const dimMats = (night) => {
  const d = night ? { l: '#1A2133', r: '#121826', t: '#20283A', t2: '#181F30', win: 'rgba(0,0,0,.35)', winR: 'rgba(0,0,0,.35)', lit: 'rgba(0,0,0,.35)', p: 0, ln: 'rgba(255,255,255,.05)' }
    : { l: '#9AA2AD', r: '#6D7581', t: '#B3BAC3', t2: '#9CA4AE', win: '#59616D', winR: '#4A525D', lit: '#59616D', p: 0, ln: 'rgba(255,255,255,.18)' };
  const m = mats(night);
  ['energy', 'glass', 'resi', 'white', 'brick'].forEach((x) => { m[x] = d; });
  m.house = Object.assign({}, d, { roof: [['#8C919B', '#6E737D'], ['#8C919B', '#6E737D']] });
  return m;
};
export const World = (OX, OY, HW, HH, night, shadows) => {
  const k = HW / 28;
  const S = (i, j, z) => [OX + (i - j) * HW, OY + (i + j) * HH - (z || 0) * k];
  const rect = (i0, j0, i1, j1) => poly([S(i0, j0), S(i1, j0), S(i1, j1), S(i0, j1)]);
  const base = mats(night), MD = dimMats(night), out = [], sh = [];
  let M = base;
  const ent = (ti, tj, z) => {
    const e = { cls: '', key: (ti + tj) * 100 + z * 0.1 + out.length * 1e-4, l: '', lf: 'none', r: '', rf: 'none', w1: '', w1f: 'none', w2: '', w2f: 'none', lit: '', litf: 'none', t: '', tf: 'none', t2: '', t2f: 'none', ac: '', acf: 'none', ac2: '', ac2f: 'none', ln: '', lns: 'none', lnw: 0.7, gx: 0, gy: 0, gr: 0, gf: 'none', gcls: '' };
    out.push(e); return e;
  };
  const box = (i0, j0, i1, j1, z0, h) => {
    const z1 = z0 + h;
    if (shadows && !night) {
      const G = (i, j, z) => { const p = S(i, j, 0); return [p[0] + z * 0.42 * k, p[1] + z * 0.1 * k]; };
      sh.push(poly(hull([G(i0, j0, z0), G(i1, j0, z0), G(i1, j1, z0), G(i0, j1, z0), G(i0, j0, z1), G(i1, j0, z1), G(i1, j1, z1), G(i0, j1, z1)])));
    }
    return {
      L: poly([S(i0, j1, z1), S(i1, j1, z1), S(i1, j1, z0), S(i0, j1, z0)]),
      R: poly([S(i1, j0, z1), S(i1, j1, z1), S(i1, j1, z0), S(i1, j0, z0)]),
      T: poly([S(i0, j0, z1), S(i1, j0, z1), S(i1, j1, z1), S(i0, j1, z1)]),
      fl: (u, v) => S(i0 + u * (i1 - i0), j1, z1 - v * h),
      fr: (u, v) => S(i1, j0 + u * (j1 - j0), z1 - v * h),
      top: (u, v) => S(i0 + u * (i1 - i0), j0 + v * (j1 - j0), z1)
    };
  };
  const face = (e, b, m) => { e.l = b.L; e.lf = m.l; e.r = b.R; e.rf = m.r; e.t = b.T; e.tf = m.t; };
  const dress = (e, b, m, cols, rows, sd, mu, mv) => {
    face(e, b, m);
    e.w1 = cells(b.fl, cols, rows, mu, mv, (c, r) => rnd(sd, c, r) >= m.p); e.w1f = m.win;
    e.w2 = cells(b.fr, cols, rows, mu, mv, (c, r) => rnd(sd + 5, c, r) >= m.p); e.w2f = m.winR || m.win;
    e.lit = cells(b.fl, cols, rows, mu, mv, (c, r) => rnd(sd, c, r) < m.p) + cells(b.fr, cols, rows, mu, mv, (c, r) => rnd(sd + 5, c, r) < m.p); e.litf = m.lit;
  };
  const inset = (b, f) => poly([b.top(f, f), b.top(1 - f, f), b.top(1 - f, 1 - f), b.top(f, 1 - f)]);
  const W = {
    S: S, rect: rect, out: out, sh: sh, k: k, dim: (f) => { M = f ? MD : base; },
    energy: (i, j, H, sd) => {
      const m = M.energy;
      let b = box(i + 0.1, j + 0.1, i + 0.9, j + 0.9, 0, 24), e = ent(i, j, 0);
      dress(e, b, m, 4, 2, sd, 0.16, 0.24); e.t2 = inset(b, 0.1); e.t2f = m.t2;
      const hs = Math.max(14, H - 36); b = box(i + 0.2, j + 0.2, i + 0.8, j + 0.8, 24, hs); e = ent(i, j, 24);
      dress(e, b, m, 3, Math.max(1, Math.round(hs / 7)), sd + 9, 0.2, 0.22);
      e.ac = poly([b.fl(0.88, 0), b.fl(1, 0), b.fl(1, 1), b.fl(0.88, 1)]) + poly([b.fr(0.88, 0), b.fr(1, 0), b.fr(1, 1), b.fr(0.88, 1)]); e.acf = '#FFB02E';
      const zt = 24 + hs; b = box(i + 0.34, j + 0.34, i + 0.66, j + 0.66, zt, 12); e = ent(i, j, zt); face(e, b, m);
      const c = S(i + 0.5, j + 0.5, zt + 12);
      e.ac = ell(c[0], c[1], 6 * k, 3 * k); e.acf = '#FFD27A'; e.gx = r1(c[0]); e.gy = r1(c[1] - 2 * k); e.gr = r1(4.5 * k); e.gf = '#FFF1CC'; e.gcls = 'orb';
      e.ln = 'M' + q(c) + 'L' + q([c[0], c[1] - 18 * k]); e.lns = night ? '#9FB2D4' : '#4A5874'; e.lnw = 1.2;
    },
    plant: (i, j) => {
      const m = M.energy;
      let b = box(i + 0.18, j + 0.18, i + 0.82, j + 0.82, 0, 16), e = ent(i, j, 0);
      dress(e, b, m, 3, 1, 7, 0.2, 0.3); e.t2 = inset(b, 0.12); e.t2f = m.t2;
      e.ac = poly([b.fl(0, 0.2), b.fl(1, 0.2), b.fl(1, 0.32), b.fl(0, 0.32)]) + poly([b.fr(0, 0.2), b.fr(1, 0.2), b.fr(1, 0.32), b.fr(0, 0.32)]); e.acf = '#FFB02E';
      b = box(i + 0.36, j + 0.36, i + 0.64, j + 0.64, 16, 12); e = ent(i, j, 16); face(e, b, m);
      const c = S(i + 0.5, j + 0.5, 28);
      e.ac = ell(c[0], c[1], 5 * k, 2.5 * k); e.acf = '#FFD27A'; e.gx = r1(c[0]); e.gy = r1(c[1] - 1.5 * k); e.gr = r1(3.6 * k); e.gf = '#FFF1CC'; e.gcls = 'orb';
      e.ln = 'M' + q(c) + 'L' + q([c[0], c[1] - 12 * k]); e.lns = night ? '#9FB2D4' : '#4A5874'; e.lnw = 1.1;
    },
    glass: (i, j, H, sd) => {
      const m = M.glass;
      let b = box(i + 0.08, j + 0.08, i + 0.92, j + 0.92, 0, 12), e = ent(i, j, 0);
      dress(e, b, M.white, 5, 1, sd, 0.14, 0.28);
      const tall = H > 105, hs = H - 12 - (tall ? 16 : 0);
      b = box(i + 0.16, j + 0.16, i + 0.84, j + 0.84, 12, hs); e = ent(i, j, 12); face(e, b, m);
      const rows = Math.max(2, Math.round(hs / 8));
      e.ln = grid(b.fl, 4, rows) + grid(b.fr, 4, rows); e.lns = m.ln;
      e.lit = cells(b.fl, 4, rows, 0.06, 0.1, (c, r) => rnd(sd, c, r) < m.p) + cells(b.fr, 4, rows, 0.06, 0.1, (c, r) => rnd(sd + 5, c, r) < m.p); e.litf = m.lit;
      if (!night) { e.ac = poly([b.fl(0, 0.05), b.fl(1, 0.2), b.fl(1, 0.38), b.fl(0, 0.23)]); e.acf = 'rgba(255,255,255,.17)'; }
      e.t2 = inset(b, 0.14); e.t2f = m.t2;
      const c = S(i + 0.5, j + 0.5, H);
      if (tall) {
        b = box(i + 0.3, j + 0.3, i + 0.7, j + 0.7, 12 + hs, 16); e = ent(i, j, 12 + hs); face(e, b, m);
        e.ln = grid(b.fl, 2, 2) + grid(b.fr, 2, 2) + 'M' + q(c) + 'L' + q([c[0], c[1] - 14 * k]); e.lns = m.ln;
      } else { e.ac2 = ell(c[0], c[1], 7 * k, 3.5 * k); e.ac2f = night ? '#2A3A5E' : '#F1F6FA'; }
    },
    resi: (i, j, H, mat, sd) => {
      const m = M[mat], b = box(i + 0.13, j + 0.13, i + 0.87, j + 0.87, 0, H), e = ent(i, j, 0), rows = Math.max(1, Math.round(H / 9));
      dress(e, b, m, 3, rows, sd, 0.2, 0.24);
      let d = ''; for (let r = 1; r < rows; r++) d += 'M' + q(b.fl(0, r / rows)) + 'L' + q(b.fl(1, r / rows));
      e.ln = d; e.lns = night ? 'rgba(255,255,255,.06)' : 'rgba(255,255,255,.55)';
      e.t2 = inset(b, 0.12); e.t2f = m.t2;
      e.ac = poly([b.top(0.56, 0.2), b.top(0.8, 0.2), b.top(0.8, 0.44), b.top(0.56, 0.44)]); e.acf = night ? '#27324C' : '#F7F9FB';
    },
    house: (i, j, v, sd) => {
      const m = M.house, H = 13, b = box(i + 0.2, j + 0.24, i + 0.8, j + 0.76, 0, H), e = ent(i, j, 0), rf = m.roof[v % 2];
      const i0 = i + 0.13, i1 = i + 0.87, j0 = j + 0.17, j1 = j + 0.83, jm = j + 0.5, zr = H + 12;
      e.l = b.L; e.lf = m.l; e.r = b.R + poly([S(i + 0.8, j + 0.24, H), S(i + 0.8, j + 0.76, H), S(i + 0.8, jm, zr - 1)]); e.rf = m.r;
      e.w1 = cells(b.fl, 3, 1, 0.26, 0.3, (c) => night ? rnd(sd, c, 1) >= m.p : true); e.w1f = m.win;
      e.w2 = cells(b.fr, 2, 1, 0.3, 0.32); e.w2f = m.winR || m.win;
      if (night) { e.lit = cells(b.fl, 3, 1, 0.26, 0.3, (c) => rnd(sd, c, 1) < m.p); e.litf = m.lit; }
      e.t = poly([S(i0, j0, H), S(i1, j0, H), S(i1, jm, zr), S(i0, jm, zr)]); e.tf = rf[1];
      e.t2 = poly([S(i0, j1, H), S(i1, j1, H), S(i1, jm, zr), S(i0, jm, zr)]); e.t2f = rf[0];
      e.ln = 'M' + q(S(i0, jm, zr)) + 'L' + q(S(i1, jm, zr)); e.lns = night ? 'rgba(255,255,255,.12)' : 'rgba(255,255,255,.45)'; e.lnw = 1;
      if (shadows && !night) sh.push(poly(hull([S(i0, j0, 0), S(i1, j0, 0), S(i1, j1, 0), S(i0, j1, 0)].map((p) => p).concat([[S(i1, jm, 0)[0] + zr * 0.42 * k, S(i1, jm, 0)[1] + zr * 0.1 * k], [S(i0, jm, 0)[0] + zr * 0.42 * k, S(i0, jm, 0)[1] + zr * 0.1 * k]]))));
    },
    tree: (i, j, s, wild) => {
      const c = S(i, j, 0), e = ent(Math.floor(i), Math.floor(j), 1), col = wild ? M.wild : M.tree, z = s * k;
      e.l = ell(c[0], c[1] - 5 * z, 5.2 * z, 4.6 * z); e.lf = col[0];
      e.t = ell(c[0] - 1.3 * z, c[1] - 6.6 * z, 3.5 * z, 3 * z); e.tf = col[1];
      if (shadows && !night) sh.push(ell(c[0] + 3.4 * z, c[1] + 0.6, 5 * z, 2.3 * z));
    },
    ware: (i0, j0, i1, j1) => {
      const m = M.brick, b = box(i0, j0, i1, j1, 0, 13), e = ent(Math.ceil(i1) - 1, Math.ceil(j1) - 1, 0);
      face(e, b, m);
      e.w1 = cells(b.fl, Math.round((i1 - i0) * 2.5), 1, 0.22, 0.34); e.w1f = m.win;
      e.w2 = cells(b.fr, 2, 1, 0.2, 0.34); e.w2f = m.winR || m.win;
      let d = ''; for (let n = 1; n < 9; n++) d += 'M' + q(b.top(n / 9, 0)) + 'L' + q(b.top(n / 9, 1));
      e.ln = d; e.lns = night ? 'rgba(255,255,255,.07)' : 'rgba(255,255,255,.42)';
    },
    cbox: (i0, j0, i1, j1, z0, h, c3, ti, tj) => { const b = box(i0, j0, i1, j1, z0, h), e = ent(ti, tj, z0); e.l = b.L; e.lf = c3[1]; e.r = b.R; e.rf = c3[2]; e.t = b.T; e.tf = c3[0]; return [e, b]; },
    crane: (i, j, Hc, ti, tj) => {
      const e = ent(ti, tj, Hc), base = S(i, j, 0), tp = S(i, j, Hc + 8), a = S(i + 1.5, j, Hc + 2), c = S(i - 0.6, j, Hc + 2), hk = S(i + 1.2, j, Hc + 2);
      e.ln = 'M' + q(base) + 'L' + q(tp) + 'M' + q(c) + 'L' + q(a) + 'M' + q(tp) + 'L' + q(a) + 'M' + q(tp) + 'L' + q(c) + 'M' + q(hk) + 'L' + q([hk[0], hk[1] + Hc * 0.42 * k]);
      e.lns = night ? '#C99A2E' : '#F0B429'; e.lnw = 1.8;
      e.gx = r1(tp[0]); e.gy = r1(tp[1]); e.gr = 2; e.gf = '#FF5A4E'; e.gcls = 'orb';
    }
  };
  W.site = (i, j, H, Hc) => {
    const pr = W.cbox(i + 0.14, j + 0.14, i + 0.86, j + 0.86, 0, H, night ? ['#2A3550', '#1F2942', '#151D33'] : ['#E1E5EA', '#C6CCD3', '#9BA4AE'], i, j), e = pr[0], b = pr[1], rows = Math.max(2, Math.round(H / 8));
    e.ln = grid(b.fl, 3, rows) + grid(b.fr, 3, rows); e.lns = night ? 'rgba(255,255,255,.12)' : 'rgba(50,60,75,.5)';
    e.w1 = cells(b.fl, 3, rows, 0.1, 0.12, (c, r) => r > 0 && rnd(c, r, 4) < 0.8) + cells(b.fr, 3, rows, 0.1, 0.12, (c, r) => r > 0 && rnd(c, r, 9) < 0.8); e.w1f = night ? 'rgba(0,0,0,.35)' : 'rgba(40,50,65,.3)';
    W.crane(i + 0.5, j + 0.5, Hc, i, j);
  };
  W.containers = (cols) => {
    const CONT = night ? [['#3A2A32', '#2B1F27', '#20171D'], ['#22324E', '#19263D', '#121C2E'], ['#3D3524', '#2E281B', '#221D14']] : [['#F08A7B', '#E06A5A', '#B84C3F'], ['#78AEE2', '#4F8FD0', '#346CA8'], ['#F4D07C', '#E8B84A', '#BF902C']];
    for (let a = 0; a < cols; a++) for (let bb = 0; bb < 2; bb++) {
      const i0 = 5.12 + a * 0.26, j0 = 8.18 + bb * 0.34;
      W.cbox(i0, j0, i0 + 0.2, j0 + 0.3, 0, 5, CONT[(a + bb) % 3], 5, 8);
      if ((a + bb) % 2 === 0) W.cbox(i0, j0, i0 + 0.2, j0 + 0.3, 5, 5, CONT[(a + bb + 1) % 3], 5, 8);
    }
  };
  W.thermes = () => {
    const b = box(7.1, 4.12, 8.9, 4.88, 0, 12), e = ent(8, 4, 0); dress(e, b, M.white, 8, 1, 77, 0.12, 0.3);
    const c = S(8, 4.5, 12); e.ac2 = ell(c[0], c[1] - 3 * k, 13 * k, 9 * k); e.ac2f = night ? 'rgba(120,200,235,.5)' : 'rgba(170,228,246,.92)'; e.t2 = inset(b, 0.08); e.t2f = M.white.t2;
  };
  W.reactor = () => {
    const rc = S(4.5, 4.5, 0), RR = 30, RH = 30, cx = r1(rc[0]), cy = r1(rc[1]);
    const e = ent(4, 4, 0), arc = (z, sw, x) => 'A' + RR + ' ' + (RR / 2) + ' 0 0 ' + sw + ' ' + x + ' ' + (cy - z);
    e.l = 'M' + (cx - RR) + ' ' + (cy - RH) + 'L' + (cx - RR) + ' ' + cy + arc(0, 0, cx + RR) + 'L' + (cx + RR) + ' ' + (cy - RH) + 'Z'; e.lf = night ? 'url(#mp-nH) #1C2742' : 'url(#mp-mH) #B4C0CC';
    e.ac = 'M' + (cx - RR) + ' ' + (cy - 18) + arc(18, 0, cx + RR) + 'L' + (cx + RR) + ' ' + (cy - 12) + arc(12, 1, cx - RR) + 'Z'; e.acf = '#FFB02E';
    e.ln = 'M' + (cx - RR) + ' ' + (cy - 6) + arc(6, 0, cx + RR) + 'M' + (cx - RR) + ' ' + (cy - 24) + arc(24, 0, cx + RR); e.lns = night ? 'rgba(255,200,110,.5)' : 'rgba(255,255,255,.6)'; e.lnw = 1;
    e.t = ell(cx, cy - RH, RR, RR / 2); e.tf = night ? '#222E4A' : '#E6ECF1';
    e.t2 = ell(cx, cy - RH, RR * 0.7, RR * 0.35); e.t2f = night ? '#151E34' : '#C3CEDA';
    e.ac2 = ell(cx, cy - RH, RR * 0.46, RR * 0.23); e.ac2f = 'url(#mp-core) #FFC861';
    e.gx = cx; e.gy = cy - RH - 1; e.gr = 8; e.gf = '#FFEFC4'; e.gcls = 'orb';
    if (shadows && !night) sh.push(ell(cx + 12, cy + 2, RR + 4, RR / 2 + 1));
    if (night) { const e2 = ent(4, 4, 60); e2.ac2 = poly([[cx - 9, cy - RH], [cx + 9, cy - RH], [cx + 3, cy - RH - 170], [cx - 3, cy - RH - 170]]); e2.ac2f = 'url(#mp-beam) rgba(255,205,120,.25)'; }
  };
  W.lighthouse = () => {
    const pr = W.cbox(8.36, 8.36, 8.64, 8.64, 0, 42, night ? ['#2A3654', '#222D48', '#141C30'] : ['#FFFFFF', '#F3F6F9', '#C4CFDA'], 8, 8), e = pr[0], b = pr[1];
    e.ac = cells(b.fl, 1, 6, 0, 0, (c, r) => r % 2 === 1) + cells(b.fr, 1, 6, 0, 0, (c, r) => r % 2 === 1); e.acf = night ? '#7A2E2A' : '#D9534A';
    const c = S(8.5, 8.5, 47); e.ac2 = ell(c[0], c[1] + 2, 5, 3); e.ac2f = night ? '#101829' : '#33415C';
    e.gx = r1(c[0]); e.gy = r1(c[1]); e.gr = 4; e.gf = '#FFF3C4'; e.gcls = 'orb';
  };
  return W;
};
export const thumb = (kind, H, night) => {
  const w = World(32, 44, 13, 6.5, night, false), hh = Math.min(H, 96);
  if (kind === 'P') w.plant(0, 0);
  else if (kind === 'H') w.house(0, 0, 0, 3);
  else if (kind === 'T') { w.tree(0.3, 0.35, 1.5); w.tree(0.7, 0.4, 1.7); w.tree(0.45, 0.75, 1.4); }
  else if (kind === 'E') w.energy(0, 0, Math.max(60, hh), 5);
  else if (kind === 'G') w.glass(0, 0, hh, 11);
  else w.resi(0, 0, hh, 'white', 13);
  w.out.sort((a, b) => a.key - b.key);
  const A = w.S(0, 0), B = w.S(1, 0), C = w.S(1, 1), D = w.S(0, 1);
  return { parts: w.out, tile: poly([A, B, C, D]), tileS: '' };
};
export const populate = (w, e, skip, o) => {
  const opt = o || {};
  const ok = (i, j) => !skip.has(i + ',' + j);
  const trees = (l) => l.forEach((t, n) => w.tree(t[0], t[1], 1 + rnd(n, 2, 7) * 0.35));
  if (e === 0) {
    w.plant(4, 4);
    w.house(3, 3, 0, 1); w.house(5, 3, 1, 2); w.house(3, 5, 0, 3);
    w.site(5, 5, 14, 52);
    trees([[4.3, 5.3], [4.72, 5.62], [4.25, 5.8], [3.2, 3.9], [5.85, 3.85]]);
  } else if (e === 1) {
    w.energy(4, 4, 64, 2);
    w.house(3, 3, 0, 1); w.house(5, 3, 1, 2); w.house(3, 5, 0, 3);
    w.resi(5, 4, 30, 'white', 41); w.site(5, 5, 26, 72);
    trees([[4.3, 5.3], [4.72, 5.62], [4.25, 5.8]]);
    w.house(0, 3, 1, 4); w.house(1, 3, 0, 5); if (ok(0, 4)) w.house(0, 4, 0, 6); w.resi(1, 4, 34, 'resi', 42); w.house(0, 5, 1, 7); w.house(1, 5, 0, 8);
    w.ware(3.1, 7.14, 4.9, 7.86); w.containers(2); w.crane(5.45, 8.08, 30, 5, 8);
    trees([[3.4, 8.5], [3.9, 8.6], [4.5, 8.45], [0.2, 5.95], [1.85, 5.95]]);
  } else if (e === 2) {
    w.site(4, 4, 34, 118);
    trees([[3.3, 3.3], [3.3, 3.8], [3.8, 3.3], [5.7, 3.3], [5.2, 3.3], [5.7, 3.8], [3.3, 5.7], [3.3, 5.2], [3.8, 5.7], [5.7, 5.7], [5.7, 5.2], [5.2, 5.7]]);
    w.energy(0, 0, 112, 1); w.energy(1, 0, 88, 2); w.energy(0, 1, 96, 3);
    w.dim(!!opt.dimAff); w.glass(3, 0, 84, 20); w.glass(4, 0, 62, 21); w.glass(3, 1, 70, 22); w.resi(4, 1, 44, 'white', 43); w.glass(5, 0, 58, 23); w.dim(false);
    w.resi(0, 3, 64, 'resi', 44); w.resi(1, 3, 50, 'white', 45); w.resi(0, 4, 58, 'white', 46); w.resi(1, 4, 44, 'resi', 47); w.house(0, 5, 1, 9); w.house(1, 5, 0, 10);
    w.thermes(); w.resi(7, 3, 32, 'white', 48);
    w.ware(3.1, 7.14, 5.9, 7.86); w.ware(3.1, 8.14, 4.9, 8.86); w.containers(3); w.crane(5.45, 8.08, 38, 5, 8);
    trees([[7.2, 5.95], [8.85, 5.95], [0.2, 5.95], [1.85, 5.95], [7.4, 3.4], [8.6, 3.5]]);
  } else {
    w.energy(0, 0, 150, 1); w.energy(1, 0, 118, 2); w.energy(0, 1, 128, 3); w.energy(1, 1, 100, 4);
    [[3, 0, 124], [4, 0, 96], [5, 0, 112], [3, 1, 90], [4, 1, 118], [7, 0, 72], [8, 0, 56], [7, 1, 60], [8, 1, 46]].forEach((t, n) => { if (ok(t[0], t[1])) w.glass(t[0], t[1], t[2], 20 + n); });
    w.site(5, 1, 46, 86);
    [[0, 3, 92, 'resi'], [1, 3, 74, 'white'], [0, 4, 84, 'white'], [1, 4, 64, 'resi'], [0, 5, 70, 'resi'], [1, 5, 54, 'white'], [7, 3, 40, 'white'], [8, 3, 32, 'resi']].forEach((t, n) => { if (ok(t[0], t[1])) w.resi(t[0], t[1], t[2], t[3], 40 + n); });
    w.ware(3.1, 7.14, 5.9, 7.86); w.ware(3.1, 8.14, 4.9, 8.86); w.containers(3); w.crane(5.45, 8.08, 38, 5, 8);
    w.thermes(); w.reactor(); w.lighthouse();
    trees([[7.3, 7.35], [7.75, 7.3], [8.4, 7.4], [8.7, 7.75], [7.3, 8.55], [7.7, 8.75], [8.1, 8.75], [7.25, 7.95], [8.75, 8.15],
      [0.5, 7.4], [1.3, 7.5], [1.6, 8.1], [0.9, 8.2], [1.5, 8.7], [0.4, 8.6],
      [3.3, 3.3], [3.3, 3.8], [3.8, 3.3], [5.7, 3.3], [5.2, 3.3], [5.7, 3.8], [3.3, 5.7], [3.3, 5.2], [3.8, 5.7], [5.7, 5.7], [5.7, 5.2], [5.2, 5.7],
      [7.2, 5.95], [8.85, 5.95], [0.2, 5.95], [1.85, 5.95]]);
  }
};

export const SVG_DEFS = '<linearGradient id="mp-eL" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5E6C8A"></stop><stop offset="1" stop-color="#2E3852"></stop></linearGradient>\n      <linearGradient id="mp-eR" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#38435E"></stop><stop offset="1" stop-color="#171F36"></stop></linearGradient>\n      <linearGradient id="mp-gL" x1="0" y1="0" x2="0.5" y2="1"><stop offset="0" stop-color="#B5E3F9"></stop><stop offset="1" stop-color="#4E94CF"></stop></linearGradient>\n      <linearGradient id="mp-gR" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4F93CE"></stop><stop offset="1" stop-color="#1F4E8A"></stop></linearGradient>\n      <linearGradient id="mp-rL" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F8ECD9"></stop><stop offset="1" stop-color="#DCC6A6"></stop></linearGradient>\n      <linearGradient id="mp-rR" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#CDB493"></stop><stop offset="1" stop-color="#A48867"></stop></linearGradient>\n      <linearGradient id="mp-wL" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"></stop><stop offset="1" stop-color="#DFE7EE"></stop></linearGradient>\n      <linearGradient id="mp-wR" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#C5D1DC"></stop><stop offset="1" stop-color="#97A8B7"></stop></linearGradient>\n      <linearGradient id="mp-bL" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#DA846C"></stop><stop offset="1" stop-color="#B25C48"></stop></linearGradient>\n      <linearGradient id="mp-bR" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#A4503E"></stop><stop offset="1" stop-color="#7A382C"></stop></linearGradient>\n      <linearGradient id="mp-qL" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#DAD3C3"></stop><stop offset="1" stop-color="#A39A88"></stop></linearGradient>\n      <linearGradient id="mp-qR" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#B2A996"></stop><stop offset="1" stop-color="#7F7665"></stop></linearGradient>\n      <linearGradient id="mp-nL" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#33426E"></stop><stop offset="1" stop-color="#1A2440"></stop></linearGradient>\n      <linearGradient id="mp-nR" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1C2748"></stop><stop offset="1" stop-color="#0D142A"></stop></linearGradient>\n      <linearGradient id="mp-mH" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#F1F5F8"></stop><stop offset="0.45" stop-color="#B8C4CF"></stop><stop offset="1" stop-color="#7B8A99"></stop></linearGradient>\n      <linearGradient id="mp-nH" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2E3C62"></stop><stop offset="1" stop-color="#0E1630"></stop></linearGradient>\n      <linearGradient id="mp-beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFCD78" stop-opacity="0"></stop><stop offset="1" stop-color="#FFCD78" stop-opacity="0.55"></stop></linearGradient>\n      <linearGradient id="mp-pool" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8AE6EE"></stop><stop offset="1" stop-color="#35B6D3"></stop></linearGradient>\n      <radialGradient id="mp-core"><stop offset="0" stop-color="#FFFFFF"></stop><stop offset="0.5" stop-color="#FFD27A"></stop><stop offset="1" stop-color="#FF9A1F"></stop></radialGradient>';

const KIND_DRAW = {
  P: (w, i, j) => w.plant(i, j),
  H: (w, i, j) => w.house(i, j, (i + j) % 2, i * 7 + j),
  T: (w, i, j) => { w.tree(i + 0.3, j + 0.35, 1.3); w.tree(i + 0.7, j + 0.4, 1.5); w.tree(i + 0.45, j + 0.75, 1.2); },
  E: (w, i, j, h) => w.energy(i, j, Math.max(60, h), i * 3 + j),
  G: (w, i, j, h) => w.glass(i, j, h, i * 5 + j),
  R: (w, i, j, h) => w.resi(i, j, h, 'white', i * 11 + j),
};

/**
 * Construit la scène d'une ère : bâtiments de base, bâtiments posés par le joueur, sol,
 * terrains verrouillés. Renvoie des chemins SVG prêts à dessiner, en coordonnées d'écran 390 × 844.
 */
export function buildScene({ era, night, build, placed, plots, tag, dimAff, fogDocks }) {
  const e = era;
  const w = World(195, 300, 28, 14, night, true), S = w.S, rect = w.rect;
  const open = (bi, bj) => DERA[bi][bj] <= e;
  const skip = new Set();
  plots.forEach((p) => { if (build || placed.some((x) => x.plot[0] === p[0] && x.plot[1] === p[1])) skip.add(p[0] + ',' + p[1]); });
  populate(w, e, skip, { dimAff });
  for (let bi = 0; bi < 3; bi++) for (let bj = 0; bj < 3; bj++) {
    if (open(bi, bj)) continue;
    const I = BR[bi], J = BR[bj];
    for (let i = I[0]; i < I[1]; i++) for (let j = J[0]; j < J[1]; j++) for (let t = 0; t < 2; t++) {
      if (rnd(i, j, t + 11) < 0.22) continue;
      w.tree(i + 0.22 + rnd(i, j, t) * 0.56, j + 0.22 + rnd(j, i, t + 3) * 0.56, 1.05 + rnd(i, t, j) * 0.45, true);
    }
  }
  for (const p of placed) {
    const [i, j] = p.plot, h = Math.max(14, Math.min(p.height ?? 40, 110));
    if (p.done) KIND_DRAW[p.kind]?.(w, i, j, h);
    else w.site(i, j, Math.min(h, 80), Math.min(h, 80) + 40);
  }
  if (!build && e < 3) plots.forEach((p) => { if (!placed.some((x) => x.plot[0] === p[0] && x.plot[1] === p[1])) w.tree(p[0] + 0.5, p[1] + 0.5, 1.2); });
  w.out.sort((a, b) => a.key - b.key);

  const A = S(0, 0), B = S(N, 0), C = S(N, N), D = S(0, N), QH = 12, dn = (p, d) => [p[0], p[1] + d];
  let waves = '';
  for (let n = 0; n < 54; n++) waves += 'M' + r1(rnd(n, 3, 1) * 384) + ' ' + r1(150 + rnd(n, 5, 2) * 540) + 'q3 -1.6 6 0';
  const cellOpen = (i, j) => {
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
      const a = i + di, b = j + dj;
      if (a < 0 || b < 0 || a >= N || b >= N || isRoad(a) || isRoad(b)) continue;
      if (open(band(a), band(b))) return true;
    }
    return false;
  };
  let forest = '', roads = '', lanes = '', lamps = '', halo = '', grass = '';
  for (let bi = 0; bi < 3; bi++) for (let bj = 0; bj < 3; bj++) if (!open(bi, bj)) forest += rect(BR[bi][0] + 0.04, BR[bj][0] + 0.04, BR[bi][1] - 0.04, BR[bj][1] - 0.04);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const ri = isRoad(i), rj = isRoad(j);
    if ((!ri && !rj) || !cellOpen(i, j)) continue;
    if (ri && rj) roads += rect(i, j + 0.1, i + 1, j + 0.9) + rect(i + 0.1, j, i + 0.9, j + 1);
    else if (ri) { roads += rect(i + 0.1, j, i + 0.9, j + 1); lanes += 'M' + q(S(i + 0.5, j)) + 'L' + q(S(i + 0.5, j + 1)); }
    else { roads += rect(i, j + 0.1, i + 1, j + 0.9); lanes += 'M' + q(S(i, j + 0.5)) + 'L' + q(S(i + 1, j + 0.5)); }
    if (night) {
      const pts = ri && !rj ? [[i + 0.04, j + 0.5], [i + 0.96, j + 0.5]] : rj && !ri ? [[i + 0.5, j + 0.04], [i + 0.5, j + 0.96]] : [];
      pts.forEach((p) => { const c = S(p[0], p[1]); lamps += ell(c[0], c[1], 1.3, 1.3); halo += ell(c[0], c[1], 6, 3); });
    }
  }
  [[0, 1], [2, 1], [0, 2], [2, 2]].concat(e < 2 ? [[1, 1]] : []).forEach((d) => { if (open(d[0], d[1])) grass += rect(BR[d[0]][0] + 0.06, BR[d[1]][0] + 0.06, BR[d[0]][1] - 0.06, BR[d[1]][1] - 0.06); });
  const cc = S(4.5, 4.5), pond = S(7.95, 8.05);
  const g = {
    waves, wavesS: night ? 'rgba(190,215,255,.1)' : 'rgba(255,255,255,.22)',
    foam: 'M' + q(dn(D, QH + 1)) + 'L' + q(dn(C, QH + 1)) + 'L' + q(dn(B, QH + 1)), foamS: night ? 'rgba(170,205,255,.2)' : 'rgba(255,255,255,.55)',
    quayL: poly([D, C, dn(C, QH), dn(D, QH)]), quayLf: night ? '#1A2338' : 'url(#mp-qL) #CFC8B8',
    quayR: poly([B, C, dn(C, QH), dn(B, QH)]), quayRf: night ? '#10172A' : 'url(#mp-qR) #A9A08E',
    land: poly([A, B, C, D]), landF: night ? '#283556' : (e === 0 ? '#C9D7A8' : '#DAD5C8'),
    forest, forestF: night ? '#14301F' : '#4F8346',
    grass, grassF: night ? '#1F4D3A' : '#8FCC70',
    dock: open(1, 2) ? rect(3.06, 7.06, 5.94, 8.96) : '', dockF: night ? '#1C2539' : '#C3BEB1',
    plaza: e >= 2 ? rect(3.06, 3.06, 5.94, 5.94) : '', plazaF: night ? '#2A3550' : '#EAE3D3',
    ring: e >= 2 ? ell(cc[0], cc[1], 56, 28) : '', ringF: night ? '#303D5C' : '#F5EFE2', ringS: night ? 'rgba(255,200,110,.35)' : 'rgba(150,140,120,.45)',
    roads, roadF: e === 0 ? (night ? '#3A3424' : '#CDB48A') : (night ? '#121929' : '#4A515D'),
    lanes: e === 0 ? '' : lanes, laneS: night ? 'rgba(255,255,255,.26)' : 'rgba(255,255,255,.78)',
    water: (open(2, 1) ? rect(7.2, 5.18, 8.8, 5.82) : '') + (open(2, 2) ? ell(pond[0], pond[1], 14, 7) : ''), waterF: night ? '#1B5A82' : 'url(#mp-pool) #4FD3E0',
    shadow: w.sh.join(''), lamps, halo,
  };
  const ERAN = ['Hameau', 'Bourg', 'Ville', 'Métropole'];
  const locks = [];
  for (let bi = 0; bi < 3; bi++) for (let bj = 0; bj < 3; bj++) {
    if (DERA[bi][bj] !== e + 1) continue;
    const c = S((BR[bi][0] + BR[bi][1]) / 2, (BR[bj][0] + BR[bj][1]) / 2);
    locks.push({ x: r1(Math.max(8, Math.min(242, c[0] - 70))), y: r1(c[1] - 12), text: ERAN[e + 1] });
  }
  if (dimAff) { const b = S(4, 0.5, 90); locks.push({ x: r1(b[0] - 70), y: r1(b[1] - 12), text: 'Affaires · éteint', warn: true }); }
  const tp = S(tag[1], tag[2], tag[3]);
  const plotPos = plots.filter((p) => !placed.some((x) => x.plot[0] === p[0] && x.plot[1] === p[1])).map((p) => { const c = S(p[0] + 0.5, p[1] + 0.5); return { plot: p, x: r1(c[0] - 20), y: r1(c[1] - 22) }; });
  const docks = S(4.5, 8);
  return { parts: w.out, g, locks, tag: { x: r1(tp[0] - 120), y: r1(tp[1] - 40), text: tag[0] }, plotPos, cars: e >= 2, docks: { x: r1(docks[0] - 80), y: r1(docks[1] - 64) }, fogDocks };
}

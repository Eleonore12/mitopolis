/**
 * Lecture de la capture « Journal » de Foodvisor : quatre anneaux (Fat, Protein, Carbs, Fiber)
 * avec le chiffre mangé en gros au centre et l'objectif en petit dessous, plus « Eaten » en haut.
 * Fonctions pures, testées sans navigateur : elles reçoivent les mots lus par l'OCR et leurs positions.
 */
export interface Box { x0: number; y0: number; x1: number; y1: number }
export interface OcrWord { text: string; bbox: Box }

export interface ScreenshotReading {
  fatG?: number;
  proteinG?: number;
  carbsG?: number;
  fiberG?: number;
  kcal?: number;
  /** Position du mot « Eaten », pour aller lire les calories juste au-dessus. */
  eatenBox?: Box;
  day?: 'today' | 'yesterday';
}

const clean = (t: string) => t.toLowerCase().replace(/[^a-zà-ÿ0-9]/g, '');

/** Mots de l'OCR (format « blocks » de Tesseract), à plat. */
export function flattenWords(blocks: unknown): OcrWord[] {
  const out: OcrWord[] = [];
  const walk = (n: any) => {
    if (!n || typeof n !== 'object') return;
    if (Array.isArray(n)) { n.forEach(walk); return; }
    if (Array.isArray(n.words)) {
      for (const w of n.words) if (w?.text && w.bbox) out.push({ text: String(w.text), bbox: w.bbox });
      return;
    }
    for (const k of ['paragraphs', 'lines']) if (n[k]) walk(n[k]);
  };
  walk(blocks);
  return out;
}

const LABELS: Record<'fatG' | 'proteinG' | 'carbsG' | 'fiberG', string[]> = {
  fatG: ['fat', 'lipides', 'graisses'],
  proteinG: ['protein', 'proteins', 'protéines', 'proteines'],
  carbsG: ['carbs', 'glucides'],
  fiberG: ['fiber', 'fibers', 'fibres'],
};

const height = (b: Box) => b.y1 - b.y0;
const cx = (b: Box) => (b.x0 + b.x1) / 2;

/**
 * Pour chaque libellé, le chiffre mangé est le nombre le plus grand (en taille de police)
 * situé au-dessus, dans la même colonne. L'objectif « / 61 g » est plus petit et ignoré.
 */
export function pickMacros(words: OcrWord[]): ScreenshotReading {
  const r: ScreenshotReading = {};
  const numbers = words.filter((w) => /^\d{1,4}$/.test(w.text.trim()));
  for (const [key, names] of Object.entries(LABELS) as [keyof typeof LABELS, string[]][]) {
    const label = words.find((w) => names.includes(clean(w.text)));
    if (!label) continue;
    const lh = Math.max(8, height(label.bbox));
    const halfCol = Math.max(label.bbox.x1 - label.bbox.x0, lh * 3);
    const candidates = numbers.filter((n) =>
      n.bbox.y1 <= label.bbox.y0 + lh * 0.3 &&
      label.bbox.y0 - n.bbox.y1 < lh * 9 &&
      Math.abs(cx(n.bbox) - cx(label.bbox)) < halfCol);
    const best = candidates.sort((a, b) => height(b.bbox) - height(a.bbox))[0];
    if (best) r[key] = Number(best.text.trim());
  }
  const eaten = words.find((w) => ['eaten', 'mangé', 'mange', 'consommé', 'consomme'].includes(clean(w.text)));
  if (eaten) {
    r.eatenBox = eaten.bbox;
    // Parfois l'OCR lit déjà le chiffre au-dessus de « Eaten ».
    const eh = Math.max(8, height(eaten.bbox));
    const above = numbers.filter((n) => n.bbox.y1 <= eaten.bbox.y0 + eh * 0.3 && eaten.bbox.y0 - n.bbox.y1 < eh * 4 && Math.abs(cx(n.bbox) - cx(eaten.bbox)) < (eaten.bbox.x1 - eaten.bbox.x0))
      .sort((a, b) => height(b.bbox) - height(a.bbox))[0];
    if (above) r.kcal = Number(above.text.trim());
  }
  const all = words.map((w) => clean(w.text));
  if (all.includes('yesterday') || all.includes('hier')) r.day = 'yesterday';
  else if (all.includes('today') || all.includes('aujourdhui')) r.day = 'today';
  return r;
}

/** Calories estimées à partir des macros (4 kcal/g pour protéines et glucides, 9 pour les lipides). */
export const kcalFromMacros = (r: Pick<ScreenshotReading, 'proteinG' | 'carbsG' | 'fatG'>) =>
  Math.round(4 * (r.proteinG ?? 0) + 4 * (r.carbsG ?? 0) + 9 * (r.fatG ?? 0));

/** Une valeur lue est plausible ? (évite d'enregistrer un « 1100 » lu à la place de « / 100 g »). */
export const plausible = (k: 'kcal' | 'g', v: number | undefined) =>
  v != null && Number.isFinite(v) && v >= 0 && v <= (k === 'kcal' ? 8000 : 800);

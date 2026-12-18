import { flattenWords, kcalFromMacros, pickMacros, plausible, type ScreenshotReading } from './foodvisor-parse';

/**
 * Lit une capture Foodvisor dans le navigateur (Tesseract compilé en WebAssembly).
 * L'image ne quitte pas le téléphone ; les fichiers de l'OCR sont servis par l'app elle-même (/ocr).
 */
export async function readFoodvisorScreenshot(file: File, onProgress?: (pct: number) => void): Promise<ScreenshotReading & { kcalEstimated?: boolean }> {
  const bmp = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  canvas.width = bmp.width;
  canvas.height = bmp.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(bmp, 0, 0);

  const { createWorker } = await import('tesseract.js');
  let step = 0; // 0 : chargement, 1 : lecture de l'écran, 2 : lecture des calories
  const worker = await createWorker('eng', 1, {
    workerPath: '/ocr/worker.min.js',
    corePath: '/ocr/core',
    langPath: '/ocr/lang',
    workerBlobURL: false,
    logger: (m: { status: string; progress: number }) => {
      if (m.status === 'recognizing text') onProgress?.(Math.round(40 + (step === 1 ? m.progress * 50 : 50 + m.progress * 10)));
      else onProgress?.(Math.round(Math.min(40, m.progress * 40)));
    },
  });
  try {
    step = 1;
    await worker.setParameters({ tessedit_pageseg_mode: '11' as never });
    const { data } = await worker.recognize(canvas, {}, { blocks: true });
    const r: ScreenshotReading & { kcalEstimated?: boolean } = pickMacros(flattenWords(data.blocks));

    // Les calories mangées sont écrites en blanc sur fond orange : on isole la zone au-dessus de « Eaten »
    // et on garde les pixels presque blancs, en noir sur blanc, agrandis deux fois.
    if (!plausible('kcal', r.kcal) && r.eatenBox) {
      step = 2;
      const { x0, y0, x1, y1 } = r.eatenBox;
      const w = x1 - x0, h = y1 - y0;
      const left = Math.max(0, Math.round(x0 - w * 0.6)), top = Math.max(0, Math.round(y0 - h * 3.4));
      const cw = Math.min(canvas.width - left, Math.round(w * 2.2)), ch = Math.max(1, Math.round(y0 - h * 0.1) - top);
      const img = ctx.getImageData(left, top, cw, ch);
      const p = img.data;
      for (let i = 0; i < p.length; i += 4) {
        const v = Math.min(p[i], p[i + 1], p[i + 2]) > 225 ? 0 : 255;
        p[i] = p[i + 1] = p[i + 2] = v;
        p[i + 3] = 255;
      }
      const tmp = document.createElement('canvas');
      tmp.width = cw; tmp.height = ch;
      tmp.getContext('2d')!.putImageData(img, 0, 0);
      const big = document.createElement('canvas');
      big.width = cw * 2; big.height = ch * 2;
      const bctx = big.getContext('2d')!;
      bctx.imageSmoothingEnabled = true;
      bctx.drawImage(tmp, 0, 0, cw * 2, ch * 2);
      await worker.setParameters({ tessedit_pageseg_mode: '7' as never, tessedit_char_whitelist: '0123456789' });
      const { data: d2 } = await worker.recognize(big);
      const n = parseInt((d2.text ?? '').replace(/\D/g, ''), 10);
      if (plausible('kcal', n)) r.kcal = n;
    }
    if (!plausible('kcal', r.kcal) && (r.proteinG != null || r.carbsG != null || r.fatG != null)) {
      r.kcal = kcalFromMacros(r);
      r.kcalEstimated = true;
    }
    for (const k of ['proteinG', 'carbsG', 'fatG', 'fiberG'] as const) if (!plausible('g', r[k])) delete r[k];
    onProgress?.(100);
    return r;
  } finally {
    await worker.terminate();
  }
}

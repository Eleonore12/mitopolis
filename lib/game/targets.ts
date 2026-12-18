import { NUTRITION, type NutritionTargets } from './catalog';

/** Objectifs nutritionnels, côté serveur : valeurs Foodvisor par défaut, remplaçables dans Vercel. */
export function nutritionTargets(): NutritionTargets {
  const n = (name: string, fallback: number) => {
    const v = Number(process.env[name]);
    return Number.isFinite(v) && v > 0 ? v : fallback;
  };
  return {
    kcal: n('TARGET_KCAL', NUTRITION.kcal),
    proteinG: n('TARGET_PROTEIN_G', NUTRITION.proteinG),
    carbsG: n('TARGET_CARBS_G', NUTRITION.carbsG),
    fatG: n('TARGET_FAT_G', NUTRITION.fatG),
    fiberG: n('TARGET_FIBER_G', NUTRITION.fiberG),
  };
}

import type { BuildingKind } from '../types';

export const ERAS = ['Hameau', 'Bourg', 'Ville', 'Métropole'] as const;
export type EraName = (typeof ERAS)[number];

/** Niveau minimal de chaque ère. */
export const ERA_LEVEL = [1, 5, 12, 30];

export interface Card {
  name: string;
  kind: BuildingKind;
  energy: number;
  bricks: number;
  steel: number;
  height: number;
}

export interface EraConfig {
  plots: [number, number][];
  cards: Card[];
  tag: [string, number, number, number];
  next: string;
}

export const ERA_CONFIG: EraConfig[] = [
  {
    plots: [[4, 3], [3, 4], [5, 4]],
    tag: ['Première centrale', 4.5, 4.5, 34],
    next: 'Débloque les Docks et le quartier ouest',
    cards: [
      { name: 'Centrale I', kind: 'P', energy: 40, bricks: 2, steel: 0, height: 30 },
      { name: 'Maison', kind: 'H', energy: 0, bricks: 1, steel: 0, height: 24 },
      { name: 'Parc', kind: 'T', energy: 20, bricks: 0, steel: 0, height: 10 },
    ],
  },
  {
    plots: [[4, 3], [3, 4], [0, 4]],
    tag: ['Docks · protéines', 4, 7.5, 22],
    next: 'Débloque le quartier d’affaires et les Thermes',
    cards: [
      { name: 'Centrale II', kind: 'E', energy: 80, bricks: 3, steel: 0, height: 70 },
      { name: 'Maison', kind: 'H', energy: 0, bricks: 1, steel: 0, height: 24 },
      { name: 'Immeuble', kind: 'R', energy: 0, bricks: 3, steel: 1, height: 40 },
    ],
  },
  {
    plots: [[1, 1], [5, 1], [8, 3]],
    tag: ['Grand Réacteur en chantier', 4.5, 4.5, 140],
    next: 'Débloque les tours et les merveilles',
    cards: [
      { name: 'Centrale III', kind: 'E', energy: 120, bricks: 4, steel: 1, height: 100 },
      { name: 'Tour de verre', kind: 'G', energy: 0, bricks: 6, steel: 2, height: 80 },
      { name: 'Immeuble', kind: 'R', energy: 0, bricks: 3, steel: 1, height: 56 },
    ],
  },
  {
    plots: [[4, 1], [8, 3], [1, 5]],
    tag: ['Grand Réacteur', 4.5, 4.5, 56],
    next: 'Les merveilles se gagnent sur tes vraies mesures',
    cards: [
      { name: 'Centrale IV', kind: 'E', energy: 200, bricks: 6, steel: 3, height: 130 },
      { name: 'Tour de verre', kind: 'G', energy: 0, bricks: 8, steel: 4, height: 110 },
      { name: 'Immeuble', kind: 'R', energy: 0, bricks: 4, steel: 2, height: 80 },
    ],
  },
];

/** Objectifs nutritionnels quotidiens, repris de Foodvisor. Remplaçables par variables d'environnement (voir lib/game/targets.ts). */
export interface NutritionTargets { kcal: number; proteinG: number; carbsG: number; fatG: number; fiberG: number }
export const NUTRITION: NutritionTargets = { kcal: 1800, proteinG: 100, carbsG: 205, fatG: 61, fiberG: 27 };

/** Cibles personnelles (POC : réglées pour un seul profil, à rendre configurables). */
export const TARGETS = {
  sleepGoodMin: 450, // 7 h 30
  sleepFloorMin: 390, // 6 h 30
  sedentaryHighMin: 9 * 60,
  vo2maxReactor: 41,
  lighthouseNights: 30,
};

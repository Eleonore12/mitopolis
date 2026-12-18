import { describe, expect, it } from 'vitest';
import { applyMeals, drinksFromAlcohol, mergeMeals, parseCsv, parseFoodvisor } from '../lib/sources/foodvisor';

const HEAD = 'Date,Meal type,Calories (Cal),Carbohydrates (g),Fibers (g),Proteins (g),Fat (g),Alcohol (g),Quantity (g),Foodvisor grade,Food list';
const csv = (...rows: string[]) => [HEAD, ...rows].join('\n');

describe('Foodvisor', () => {
  it('parses quoted food lists with commas', () => {
    expect(parseCsv('a,"b, c ""d""",e\n1,2,3')).toEqual([['a', 'b, c "d"', 'e'], ['1', '2', '3']]);
  });
  it('reads meals and their protein', () => {
    const meals = parseFoodvisor(csv('2026-12-17,Lunch,898.9,55.1,19.8,56.4,50.8,,505.0,D,"Brazil Nuts (10g), Lentils (380g)"', '2026-12-17,Dinner,62,3.6,,11,0.2,,100,A,Skyr (100g)'));
    expect(meals).toHaveLength(2);
    expect(meals[0]).toMatchObject({ date: '2026-12-17', type: 'Lunch', proteinG: 56.4, fiberG: 19.8, alcoholG: 0, foods: 'Brazil Nuts (10g), Lentils (380g)' });
  });
  it('rejects a file that is not a Foodvisor export', () => {
    expect(() => parseFoodvisor('name,value\na,1')).toThrow(/Foodvisor/);
  });
  it('only counts new or changed meals when a full export is imported again', () => {
    const first = mergeMeals({}, parseFoodvisor(csv('2026-12-16,Lunch,475,80,9,18,9,,400,B,Dal', '2026-12-17,Lunch,500,50,5,40,20,,300,B,Poulet')));
    expect(first).toMatchObject({ added: 2, updated: 0, removed: 0 });
    const again = mergeMeals(first.meals, parseFoodvisor(csv('2026-12-16,Lunch,475,80,9,18,9,,400,B,Dal', '2026-12-17,Lunch,500,50,5,40,20,,300,B,Poulet')));
    expect(again).toMatchObject({ added: 0, updated: 0, removed: 0 });
    const next = mergeMeals(again.meals, parseFoodvisor(csv('2026-12-16,Lunch,475,80,9,18,9,,400,B,Dal', '2026-12-17,Lunch,600,50,5,45,20,,350,B,Poulet + riz', '2026-12-18,Dinner,300,10,2,30,10,,200,A,Skyr')));
    expect(next).toMatchObject({ added: 1, updated: 1, removed: 0 });
    expect(Object.keys(next.meals)).toHaveLength(3);
  });
  it('removes a meal deleted in Foodvisor within the exported period', () => {
    const a = mergeMeals({}, parseFoodvisor(csv('2026-12-16,Lunch,1,1,1,10,1,,1,A,x', '2026-12-16,Snack,1,1,1,5,1,,1,A,y', '2026-12-17,Lunch,1,1,1,10,1,,1,A,z')));
    const b = mergeMeals(a.meals, parseFoodvisor(csv('2026-12-16,Lunch,1,1,1,10,1,,1,A,x', '2026-12-17,Lunch,1,1,1,10,1,,1,A,z')));
    expect(b.removed).toBe(1);
  });
  it('adds daily protein and alcohol to the days, keeping Oura alcohol tags', () => {
    const { meals } = mergeMeals({}, parseFoodvisor(csv('2026-12-16,Lunch,1,1,1,27.4,1,,1,A,x', '2026-12-16,Dinner,1,1,1,11,1,14,1,A,vin', '2026-12-17,Lunch,1,1,1,40,1,,1,A,y')));
    const days = applyMeals([{ day: '2026-12-17', workouts: [], sleepMin: 450, alcoholDrinks: 2 }], meals);
    expect(days).toMatchObject([
      { day: '2026-12-16', proteinG: 38.4, alcoholDrinks: 1, fiberG: 2, kcal: 2 },
      { day: '2026-12-17', sleepMin: 450, alcoholDrinks: 2, proteinG: 40 },
    ]);
    expect(drinksFromAlcohol(46.6)).toBe(5);
  });
});

import { applySummaries, parseSummary } from '../lib/sources/foodvisor';
import { kcalFromMacros, pickMacros } from '../lib/ocr/foodvisor-parse';

describe('Assiette saisie (capture ou main)', () => {
  it('replaces the day totals but keeps alcohol and sleep', () => {
    const days = applySummaries([{ day: '2026-12-18', workouts: [], sleepMin: 430, proteinG: 10, alcoholDrinks: 1 }], { '2026-12-18': { kcal: 702, proteinG: 27, carbsG: 66, fatG: 35, fiberG: 15, source: 'capture', at: 'x' } });
    expect(days[0]).toMatchObject({ sleepMin: 430, alcoholDrinks: 1, proteinG: 27, fiberG: 15, kcal: 702 });
  });
  it('rejects invalid input', () => {
    expect(() => parseSummary({ date: '18/12', kcal: 1 })).toThrow(/Date/);
    expect(() => parseSummary({ date: '2026-12-18', kcal: 702, proteinG: 27, carbsG: 66, fatG: 35, fiberG: -1 })).toThrow(/fiberG/);
    expect(parseSummary({ date: '2026-12-18', kcal: 702.4, proteinG: 27, carbsG: 66, fatG: 35, fiberG: 15, source: 'capture' }).summary).toMatchObject({ kcal: 702, source: 'capture' });
  });
});

describe('Lecture de la capture Foodvisor', () => {
  const w = (text: string, x0: number, y0: number, x1: number, y1: number) => ({ text, bbox: { x0, y0, x1, y1 } });
  it('takes the big number above each label, not the small target', () => {
    const words = [
      w('702', 175, 340, 275, 395), w('Eaten', 177, 422, 273, 447), w('Today', 540, 1570, 700, 1620),
      w('35', 195, 765, 245, 805), w('/61', 185, 815, 235, 845), w('Fat', 195, 920, 250, 950),
      w('27', 440, 765, 490, 805), w('1100', 420, 815, 510, 845), w('Protein', 405, 920, 525, 950),
      w('66', 680, 765, 730, 805), w('205g', 660, 815, 750, 845), w('Carbs', 655, 920, 760, 950),
      w('15', 925, 765, 970, 805), w('127g', 905, 815, 985, 845), w('Fiber', 905, 920, 990, 950),
    ];
    expect(pickMacros(words)).toMatchObject({ fatG: 35, proteinG: 27, carbsG: 66, fiberG: 15, kcal: 702, day: 'today' });
    expect(kcalFromMacros({ proteinG: 27, carbsG: 66, fatG: 35 })).toBe(687);
  });
});

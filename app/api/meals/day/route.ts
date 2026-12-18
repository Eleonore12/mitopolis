import { NextResponse } from 'next/server';
import { isSignedIn } from '@/lib/session';
import { loadGame, saveDaySummary } from '@/lib/sync';

/** Totaux d'une journée : { date, kcal, proteinG, carbsG, fatG, fiberG, source }. */
export async function POST(req: Request) {
  if (!(await isSignedIn())) return NextResponse.json({ error: 'Non connecté.' }, { status: 401 });
  try {
    const day = await saveDaySummary(await req.json());
    return NextResponse.json({ ok: true, day, game: await loadGame() });
  } catch (e) {
    return NextResponse.json({ ok: false, message: (e as Error).message }, { status: 400 });
  }
}

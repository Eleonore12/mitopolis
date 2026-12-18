import { NextResponse } from 'next/server';
import { placeBuilding } from '@/lib/game/engine';
import { isSignedIn } from '@/lib/session';
import { getPlaced, setPlaced } from '@/lib/store';
import { loadGame } from '@/lib/sync';

export async function POST(req: Request) {
  if (!(await isSignedIn())) return NextResponse.json({ error: 'Non connecté.' }, { status: 401 });
  const body = await req.json().catch(() => null);
  const plot = body?.plot;
  if (!Array.isArray(plot) || plot.length !== 2 || typeof body?.name !== 'string') return NextResponse.json({ error: 'Requête invalide.' }, { status: 400 });
  const game = await loadGame();
  try {
    const next = placeBuilding(game.state, await getPlaced(), [Number(plot[0]), Number(plot[1])], body.name, new Date().toISOString().slice(0, 10));
    await setPlaced(next);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 409 });
  }
  return NextResponse.json({ game: await loadGame() });
}

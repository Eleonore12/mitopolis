import { NextResponse } from 'next/server';
import { isSignedIn } from '@/lib/session';
import { importFoodvisor, loadGame } from '@/lib/sync';

const MAX_BYTES = 5 * 1024 * 1024;

/** Reçoit le texte brut d'un export CSV Foodvisor. */
export async function POST(req: Request) {
  if (!(await isSignedIn())) return NextResponse.json({ error: 'Non connecté.' }, { status: 401 });
  const text = await req.text();
  if (!text.trim()) return NextResponse.json({ ok: false, message: 'Fichier vide.' }, { status: 400 });
  if (text.length > MAX_BYTES) return NextResponse.json({ ok: false, message: 'Fichier trop lourd (5 Mo maximum).' }, { status: 413 });
  const result = await importFoodvisor(text);
  return NextResponse.json({ ...result, game: await loadGame() });
}

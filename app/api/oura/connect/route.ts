import { randomBytes } from 'node:crypto';
import { NextResponse } from 'next/server';
import { isSignedIn } from '@/lib/session';
import { authorizeUrl, ouraConfigured } from '@/lib/sources/oura';
import { setOuraState } from '@/lib/store';

export async function GET(req: Request) {
  if (!(await isSignedIn())) return NextResponse.redirect(new URL('/login', req.url));
  if (!ouraConfigured()) return NextResponse.json({ error: 'Variables OURA_CLIENT_ID, OURA_CLIENT_SECRET et OURA_REDIRECT_URI manquantes.' }, { status: 500 });
  const state = randomBytes(16).toString('hex');
  await setOuraState(state);
  return NextResponse.redirect(authorizeUrl(state));
}

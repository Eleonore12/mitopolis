import { NextResponse } from 'next/server';
import { isSignedIn } from '@/lib/session';
import { exchangeCode } from '@/lib/sources/oura';
import { getOuraState, setOuraState, setOuraTokens } from '@/lib/store';
import { sync } from '@/lib/sync';

export async function GET(req: Request) {
  if (!(await isSignedIn())) return NextResponse.redirect(new URL('/login', req.url));
  const url = new URL(req.url);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const expected = await getOuraState();
  if (!code || !state || state !== expected) return NextResponse.redirect(new URL('/?oura=refus', req.url));
  await setOuraState('');
  await setOuraTokens(await exchangeCode(code));
  await sync();
  return NextResponse.redirect(new URL('/?oura=ok', req.url));
}

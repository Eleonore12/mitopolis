import { NextResponse } from 'next/server';
import { checkPassword, startSession } from '@/lib/session';

export async function POST(req: Request) {
  const form = await req.formData();
  const ok = checkPassword(String(form.get('password') ?? ''));
  if (!ok) return NextResponse.redirect(new URL('/login?error=1', req.url), 303);
  await startSession();
  return NextResponse.redirect(new URL('/', req.url), 303);
}

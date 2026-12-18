import { createHmac, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

const COOKIE = 'mito_session';
const MAX_AGE = 60 * 60 * 24 * 30;

const secret = () => {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 16) throw new Error('SESSION_SECRET manquant ou trop court (16 caractères minimum).');
  return s;
};

const sign = (value: string) => createHmac('sha256', secret()).update(value).digest('base64url');

export const makeToken = (now = Date.now()) => {
  const payload = String(now + MAX_AGE * 1000);
  return payload + '.' + sign(payload);
};

export const verifyToken = (token: string | undefined, now = Date.now()) => {
  if (!token) return false;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return false;
  const expected = Buffer.from(sign(payload));
  const got = Buffer.from(sig);
  if (expected.length !== got.length || !timingSafeEqual(expected, got)) return false;
  return Number(payload) > now;
};

export const checkPassword = (input: string) => {
  const pw = process.env.APP_PASSWORD;
  if (!pw) return false;
  const a = Buffer.from(input);
  const b = Buffer.from(pw);
  return a.length === b.length && timingSafeEqual(a, b);
};

export async function isSignedIn() {
  const jar = await cookies();
  return verifyToken(jar.get(COOKIE)?.value);
}

export async function requireSession() {
  if (!(await isSignedIn())) redirect('/login');
}

export async function startSession() {
  const jar = await cookies();
  jar.set(COOKIE, makeToken(), { httpOnly: true, secure: true, sameSite: 'lax', path: '/', maxAge: MAX_AGE });
}

export async function endSession() {
  const jar = await cookies();
  jar.delete(COOKIE);
}

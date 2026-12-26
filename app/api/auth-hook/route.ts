import { createPublicKey, verify } from 'node:crypto';
import { NextResponse } from 'next/server';
import { fail } from '@/lib/api/http';
import { hasTicket } from '@/lib/guest/server';

const MAX_AGE_MS = 5 * 60_000;
const base64url = (value: string) => Buffer.from(value, 'utf8').toString('base64url');

/** Checks Neon Auth's detached signature over the time and the exact body. */
async function isFromNeon(raw: string, headers: Headers): Promise<boolean> {
  const [signature, kid, timestamp] = ['signature', 'signature-kid', 'timestamp'].map((h) => headers.get(`neon-better-auth-${h}`));
  if (!signature || !kid || !timestamp || !(Math.abs(Date.now() - Number(timestamp)) < MAX_AGE_MS)) return false;
  const res = await fetch(`${process.env.NEON_AUTH_BASE_URL}/.well-known/jwks.json`, { signal: AbortSignal.timeout(3000) });
  const { keys } = (await res.json()) as { keys: (JsonWebKey & { kid: string })[] };
  const jwk = keys.find((k) => k.kid === kid);
  const [header, empty, mark] = signature.split('.');
  if (!jwk || empty !== '' || !mark) return false;
  const signed = `${header}.${base64url(`${timestamp}.${base64url(raw)}`)}`;
  return verify(null, Buffer.from(signed), createPublicKey({ key: jwk as never, format: 'jwk' }), Buffer.from(mark, 'base64url'));
}

/**
 * Neon Auth asks this before it creates any account. Google vouches for an
 * address; everything else must be a guest account Waw just asked for. So
 * nobody can claim another person's address with a password.
 */
export async function POST(req: Request) {
  const raw = await req.text();
  if (!(await isFromNeon(raw, req.headers).catch(() => false))) return fail('not_found', 404);
  const { event_type, user } = JSON.parse(raw) as { event_type: string; user?: { email?: string; email_verified?: boolean } };
  if (event_type !== 'user.before_create') return NextResponse.json({ ok: true });
  const allowed = user?.email_verified === true || (!!user?.email && (await hasTicket(user.email)));
  if (!allowed) console.warn('[auth-hook] refused a sign-up', { verified: user?.email_verified });
  return NextResponse.json(allowed ? { allowed } : { allowed, error_code: 'SIGN_UP_NOT_ALLOWED', error_message: 'Sign in with Google.' });
}

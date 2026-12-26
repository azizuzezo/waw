import { NextResponse } from 'next/server';
import { fail } from '@/lib/api/http';
import { auth } from '@/lib/auth/server';
import { sql } from '@/lib/db/admin';
import { ensureProfile } from '@/lib/db/profile';
import { openGuestSpace } from '@/lib/guest/seed';
import { guestTicket } from '@/lib/guest/server';
import { isTimezone } from '@/lib/notify/settings';

export const maxDuration = 60;

/** Opens Waw without an account. Body: { timezone, task? }. Someone who already has a session keeps it. */
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const { data: session } = await auth.getSession();
  if (session?.user) return NextResponse.json({ path: '/dashboard' });

  const address = req.headers.get('cf-connecting-ip') ?? 'local';
  const ticket = await guestTicket(address);
  if (!ticket) return fail('guest_limit', 429);
  try {
    const { data, error } = await auth.signUp.email({ ...ticket, name: 'Guest' });
    if (error || !data?.user) throw new Error(error?.message ?? 'no user');
    await ensureProfile(data.user.id);
    const task = typeof body.task === 'string' ? body.task.trim().slice(0, 120) : '';
    const slug = await openGuestSpace(data.user.id, isTimezone(body.timezone) ? body.timezone : 'Asia/Kolkata', task || undefined);
    return NextResponse.json({ path: `/${slug}/dashboard` });
  } catch (cause) {
    console.error('[guest]', cause);
    await sql`DELETE FROM neon_auth."user" WHERE email = ${ticket.email}`.catch(() => {});
    return fail('guest_failed', 502);
  }
}

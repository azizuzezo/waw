import { NextResponse } from 'next/server';
import { fail, memberOf } from '@/lib/api/http';
import { auth } from '@/lib/auth/server';
import { isGuest } from '@/lib/guest/shared';
import { normalizePhone, removePhone, sendPhoneCode, verifyPhoneCode } from '@/lib/notify/settings';

/** Sends a code to a number, or checks one when `code` is given. */
export async function POST(req: Request) {
  const { workspaceId, phone: input, code } = await req.json().catch(() => ({}));
  const member = await memberOf(workspaceId);
  if (member.error) return member.error;
  // Anyone can be a guest, so a guest may not make Waw message a number.
  if (isGuest(member.user.email)) return fail('guest', 403);
  const phone = normalizePhone(input);
  if (!phone) return fail('bad_phone', 400);
  const error = code === undefined
    ? await sendPhoneCode(member.user.id, member.workspaceId, phone)
    : await verifyPhoneCode(member.user.id, phone, String(code).replace(/\D/g, ''));
  if (error) return fail(error, error === 'too_many_codes' ? 429 : error === 'whatsapp_unavailable' ? 503 : 400);
  return NextResponse.json({ phone });
}

export async function DELETE() {
  const { data: session } = await auth.getSession();
  if (!session?.user) return fail('unauthorized', 401);
  await removePhone(session.user.id);
  return NextResponse.json({ ok: true });
}

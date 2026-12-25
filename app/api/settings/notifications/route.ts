import { NextResponse } from 'next/server';
import { fail, memberOf } from '@/lib/api/http';
import { auth } from '@/lib/auth/server';
import { emailConfigured } from '@/lib/email';
import { whatsAppStatus } from '@/lib/hub';
import { wake } from '@/lib/notify/reminders';
import { getSettings, isTimezone, nextLocalTime, saveSettings } from '@/lib/notify/settings';

export async function GET() {
  const { data: session } = await auth.getSession();
  if (!session?.user) return fail('unauthorized', 401);
  const [settings, whatsapp] = await Promise.all([getSettings(session.user.id), whatsAppStatus()]);
  return NextResponse.json({
    settings,
    email: session.user.email,
    emailAvailable: emailConfigured(),
    whatsapp: { online: whatsapp.state === 'online', number: whatsapp.number },
  });
}

export async function PUT(req: Request) {
  const body = await req.json().catch(() => ({}));
  const member = await memberOf(body.workspaceId);
  if (member.error) return member.error;
  const { timezone, briefingTime } = body;
  if (!isTimezone(timezone) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(briefingTime)) return fail('bad_request', 400);
  const next = {
    ...(await getSettings(member.user.id)),
    timezone,
    briefingTime,
    whatsappEnabled: body.whatsappEnabled === true,
    emailEnabled: body.emailEnabled === true,
    briefingEnabled: body.briefingEnabled === true,
  };
  await saveSettings(member.user.id, member.workspaceId, next);
  if (next.briefingEnabled) await wake(nextLocalTime(briefingTime, timezone));
  return NextResponse.json({ settings: next });
}

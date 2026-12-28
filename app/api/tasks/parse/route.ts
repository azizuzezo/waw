import { NextResponse } from 'next/server';
import { takeQuota } from '@/lib/ai/guard';
import { extractJson } from '@/lib/ai/sarvam';
import { fail, memberOf } from '@/lib/api/http';
import { dayTable } from '@/lib/assistant/context';
import { isDate } from '@/lib/habits';
import { addDays, isTimezone, localDate, localTime } from '@/lib/notify/settings';

export const maxDuration = 30;

/** Reads a date or time out of a task title, the way Ask Waw does. */
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const member = await memberOf(body.workspaceId);
  if (member.error) return member.error;
  const text = typeof body.text === 'string' ? body.text.trim().slice(0, 300) : '';
  const timezone = body.timezone;
  if (!text || !isTimezone(timezone)) return fail('bad_request', 400);
  if (!(await takeQuota(member.user.id))) return fail('daily_limit', 429);
  const now = new Date();
  const today = localDate(now, timezone);
  try {
    const out = await extractJson<{ due_date: string | null; due_time: string | null }>(
      [
        'You read a task title typed into a to-do app and find a date or time in it.',
        `It is ${localTime(now, timezone)} on ${today} in ${timezone}.`,
        `Dates: ${dayTable(today)}.`,
        'The text may be in English, Hindi, Hinglish, Indonesian or any Indian language. "kal" for a task means tomorrow. "shaam" is evening, "subah" is morning, "baje" is o\'clock.',
        'If the text contains a date, return due_date as YYYY-MM-DD. If it contains a time, return due_time as HH:MM in 24-hour time. If only a time is given, use today, or tomorrow if that time has already passed.',
        'If there is no date or time, return null for both. Never invent a date.',
      ].join('\n'),
      text,
      { type: 'object', additionalProperties: false, required: ['due_date', 'due_time'], properties: { due_date: { type: ['string', 'null'] }, due_time: { type: ['string', 'null'] } } },
    );
    const due = isDate(out.due_date) && out.due_date >= today && out.due_date <= addDays(today, 366) ? out.due_date : null;
    const time = typeof out.due_time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(out.due_time) ? out.due_time : null;
    return NextResponse.json({ due_date: due, due_time: time });
  } catch (error) {
    console.error('[tasks/parse]', error);
    return fail('parse_failed', 502);
  }
}

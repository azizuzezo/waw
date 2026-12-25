import 'server-only';
import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import { sql } from '@/lib/db/admin';
import { sendWhatsApp } from '@/lib/hub';

export interface NotificationSettings {
  timezone: string;
  phone: string | null;
  phoneVerified: boolean;
  whatsappEnabled: boolean;
  emailEnabled: boolean;
  briefingEnabled: boolean;
  /** "HH:MM" in the person's own time zone. */
  briefingTime: string;
}

const CODES_PER_DAY = 5;
const CODE_ATTEMPTS = 5;

export const isTimezone = (value: unknown): value is string => {
  if (typeof value !== 'string' || value.length > 64) return false;
  try {
    new Intl.DateTimeFormat('en', { timeZone: value });
    return true;
  } catch {
    return false;
  }
};

export async function getSettings(userId: string): Promise<NotificationSettings> {
  const [row] = await sql`SELECT * FROM notification_settings WHERE user_id = ${userId}`;
  return {
    timezone: row?.timezone ?? 'Asia/Jakarta',
    phone: row?.phone ?? null,
    phoneVerified: !!row?.phone_verified_at,
    whatsappEnabled: row?.whatsapp_enabled ?? true,
    emailEnabled: row?.email_enabled ?? true,
    briefingEnabled: row?.briefing_enabled ?? false,
    briefingTime: (row?.briefing_time ?? '07:00').slice(0, 5),
  };
}

export async function saveSettings(userId: string, workspaceId: string, next: NotificationSettings) {
  await sql`
    INSERT INTO notification_settings AS s
      (user_id, workspace_id, timezone, whatsapp_enabled, email_enabled, briefing_enabled, briefing_time, briefing_next_at)
    VALUES (${userId}, ${workspaceId}, ${next.timezone}, ${next.whatsappEnabled}, ${next.emailEnabled},
      ${next.briefingEnabled}, ${next.briefingTime}, ${nextLocalTime(next.briefingTime, next.timezone)})
    ON CONFLICT (user_id) DO UPDATE SET
      workspace_id = EXCLUDED.workspace_id, timezone = EXCLUDED.timezone,
      whatsapp_enabled = EXCLUDED.whatsapp_enabled, email_enabled = EXCLUDED.email_enabled,
      briefing_enabled = EXCLUDED.briefing_enabled, briefing_time = EXCLUDED.briefing_time,
      briefing_next_at = EXCLUDED.briefing_next_at`;
}

/** Offset of a zone from UTC at a moment, in milliseconds. */
function offsetAt(at: number, timezone: string) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric',
    hour: 'numeric', minute: 'numeric', second: 'numeric',
  }).formatToParts(at);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second')) - Math.floor(at / 1000) * 1000;
}

/** Turns wall-clock time ("2026-12-28T09:00") in a zone into a moment. */
export function zonedTime(local: string, timezone: string): Date {
  const asUtc = Date.parse(`${local.slice(0, 16)}:00Z`);
  if (Number.isNaN(asUtc)) throw new Error('bad_time');
  const guess = asUtc - offsetAt(asUtc, timezone);
  return new Date(asUtc - offsetAt(guess, timezone));
}

/** "2026-12-28T09:00" for a moment, as read on a clock in that zone. */
export const localTime = (at: Date, timezone: string) =>
  new Date(at.getTime() + offsetAt(at.getTime(), timezone)).toISOString().slice(0, 16);

export const localDate = (at: Date, timezone: string) => localTime(at, timezone).slice(0, 10);

export const addDays = (date: string, days: number) =>
  new Date(Date.parse(`${date}T00:00:00Z`) + days * 864e5).toISOString().slice(0, 10);

/** The next time a clock in that zone shows `time`. */
export function nextLocalTime(time: string, timezone: string, now = new Date()): Date {
  const today = localDate(now, timezone);
  const at = zonedTime(`${today}T${time}`, timezone);
  return at > now ? at : zonedTime(`${addDays(today, 1)}T${time}`, timezone);
}

// ── Phone numbers ───────────────────────────────────────────────────────────

/** "+62 812-3456-7890" or "0812..." (Indonesia) to "6281234567890". */
export function normalizePhone(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  let digits = input.replace(/\D/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  else if (digits.startsWith('0')) digits = `62${digits.slice(1)}`;
  return /^[1-9]\d{8,14}$/.test(digits) ? digits : null;
}

const hashCode = (userId: string, phone: string, code: string) =>
  createHmac('sha256', process.env.NEON_AUTH_COOKIE_SECRET!).update(`phone:${userId}:${phone}:${code}`).digest('base64url');

export async function sendPhoneCode(userId: string, workspaceId: string, phone: string): Promise<string | null> {
  const code = String(randomInt(100_000, 1_000_000));
  // The number only replaces a verified one after the new code is entered.
  const [row] = await sql`
    INSERT INTO notification_settings AS s (user_id, workspace_id, codes_sent, codes_day)
    VALUES (${userId}, ${workspaceId}, 1, current_date)
    ON CONFLICT (user_id) DO UPDATE SET
      codes_sent = CASE WHEN s.codes_day = current_date THEN s.codes_sent + 1 ELSE 1 END,
      codes_day = current_date
    RETURNING codes_sent`;
  if (row.codes_sent > CODES_PER_DAY) return 'too_many_codes';

  const sent = await sendWhatsApp(phone, `*WAW Reminder*\n\n${code} is your Waw code. Enter it on waw.ai.id to get reminders here.\n\nIt works for 10 minutes. If you did not ask for it, ignore this message.`);
  if (!sent.ok) {
    console.error('[phone code]', sent.error);
    return 'whatsapp_unavailable';
  }
  await sql`
    UPDATE notification_settings SET code_hash = ${hashCode(userId, phone, code)},
      code_expires_at = now() + interval '10 minutes', code_attempts = 0
    WHERE user_id = ${userId}`;
  return null;
}

export async function verifyPhoneCode(userId: string, phone: string, code: string): Promise<string | null> {
  const [row] = await sql`
    UPDATE notification_settings SET code_attempts = code_attempts + 1
    WHERE user_id = ${userId} AND code_hash IS NOT NULL AND code_expires_at > now() AND code_attempts < ${CODE_ATTEMPTS}
    RETURNING code_hash`;
  if (!row) return 'code_expired';
  const given = Buffer.from(hashCode(userId, phone, code));
  const expected = Buffer.from(row.code_hash);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return 'wrong_code';

  // A number belongs to whoever proved it last.
  await sql`UPDATE notification_settings SET phone = NULL, phone_verified_at = NULL WHERE phone = ${phone} AND user_id <> ${userId}`;
  await sql`
    UPDATE notification_settings SET phone = ${phone}, phone_verified_at = now(), whatsapp_enabled = true, code_hash = NULL
    WHERE user_id = ${userId}`;
  return null;
}

export const removePhone = (userId: string) =>
  sql`UPDATE notification_settings SET phone = NULL, phone_verified_at = NULL, code_hash = NULL WHERE user_id = ${userId}`;

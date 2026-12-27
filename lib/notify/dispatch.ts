import 'server-only';
import { writeBriefing } from '@/lib/assistant/briefing';
import { sql } from '@/lib/db/admin';
import { APP_URL, emailConfigured, sendEmail } from '@/lib/email';
import { removeOldGuests } from '@/lib/guest/server';
import { isGuest } from '@/lib/guest/shared';
import { sendWhatsApp } from '@/lib/hub';
import { habitNudge } from './habits';
import { resolutionNudge } from '@/lib/resolutions';
import { nextLocalTime } from './settings';

interface Recipient {
  user_id: string;
  email: string;
  slug: string;
  phone: string | null;
  whatsapp: boolean;
  by_email: boolean;
}

interface Message { title: string; body: string; path: string; label: string }

/** WhatsApp and email as the person chose; email also covers a failed WhatsApp. */
async function deliver(to: Recipient, message: Message): Promise<string> {
  const url = `${APP_URL}/${to.slug}${message.path}`;
  const sent: string[] = [];
  let failed = '';
  if (to.phone && to.whatsapp) {
    const result = await sendWhatsApp(to.phone, `*WAW Reminder*\n\n*${message.title}*\n${message.body ? `${message.body}\n` : ''}\n${url}`);
    if (result.ok) sent.push('WhatsApp');
    else failed = 'WhatsApp failed';
  }
  if ((to.by_email || failed) && emailConfigured() && !isGuest(to.email)) {
    try {
      await sendEmail({ to: to.email, subject: message.title, body: message.body, action: { label: message.label, url } });
      sent.push('email');
    } catch (error) {
      console.error('[deliver] email', error);
      failed = [failed, 'email failed'].filter(Boolean).join(', ');
    }
  }
  return [sent.length ? `Sent by ${sent.join(' and ')}` : 'Shown in Waw', failed].filter(Boolean).join('. ');
}

async function sendReminders() {
  // Claiming and rescheduling happen in one statement, so two runs at once
  // never send the same reminder twice. Repeats keep their wall-clock time.
  const due = await sql`
    WITH due AS (
      SELECT r.id, COALESCE(s.timezone, 'Asia/Jakarta') AS tz FROM reminders r
      LEFT JOIN notification_settings s USING (user_id)
      WHERE r.status = 'scheduled' AND r.remind_at <= now()
      ORDER BY r.remind_at LIMIT 25 FOR UPDATE OF r SKIP LOCKED
    )
    UPDATE reminders r SET
      last_sent_at = now(),
      status = CASE WHEN r.repeat = 'none' THEN 'done' ELSE 'scheduled' END,
      remind_at = CASE WHEN r.repeat = 'none' THEN r.remind_at ELSE (
        SELECT min(t AT TIME ZONE due.tz) FROM generate_series(
          r.remind_at AT TIME ZONE due.tz, (now() AT TIME ZONE due.tz) + interval '2 months',
          CASE r.repeat WHEN 'daily' THEN interval '1 day' WHEN 'weekly' THEN interval '7 days' ELSE interval '1 month' END
        ) t WHERE t AT TIME ZONE due.tz > now()
      ) END
    FROM due, profiles p, workspaces w
    WHERE r.id = due.id AND p.id = r.user_id AND w.id = r.workspace_id
    RETURNING r.id, r.user_id, r.workspace_id, r.title, r.note, r.document_id, r.task_id, r.event_id, r.habit_id, r.resolution_id, due.tz, p.email, w.slug,
      (SELECT task_number FROM tasks WHERE id = r.task_id) AS task_number,
      (SELECT phone FROM notification_settings s WHERE s.user_id = r.user_id AND phone_verified_at IS NOT NULL) AS phone,
      COALESCE((SELECT whatsapp_enabled FROM notification_settings s WHERE s.user_id = r.user_id), true) AS whatsapp,
      COALESCE((SELECT email_enabled FROM notification_settings s WHERE s.user_id = r.user_id), true) AS by_email`;

  for (const r of due) {
    let body: string = r.note ?? '';
    if (r.habit_id) {
      const nudge = await habitNudge(r.habit_id, r.tz);
      if (nudge === null) {
        await sql`UPDATE reminders SET last_result = 'Not sent, already done' WHERE id = ${r.id}`;
        continue;
      }
      body = nudge;
    }
    if (r.resolution_id) {
      const nudge = await resolutionNudge(r.resolution_id, r.tz);
      if (nudge === null) {
        await sql`UPDATE reminders SET last_result = 'Not sent, resolution archived' WHERE id = ${r.id}`;
        continue;
      }
      body = nudge;
    }
    const path = r.task_number ? `/tasks/${r.task_number}`
      : r.document_id ? `/documents?open=${r.document_id}`
      : r.event_id ? '/calendar'
      : r.habit_id ? '/habits'
      : r.resolution_id ? '/resolution' : '/reminders';
    await sql`
      INSERT INTO notifications (user_id, type, title, body, link, workspace_id)
      VALUES (${r.user_id}, 'reminder', ${r.title}, ${body || null}, ${`/${r.slug}${path}`}, ${r.workspace_id})`;
    const result = await deliver(r as unknown as Recipient, { title: r.title, body, path, label: 'Open in Waw' });
    await sql`UPDATE reminders SET last_result = ${result} WHERE id = ${r.id}`;
  }
  return due.length;
}

async function sendBriefings() {
  const due = await sql`
    SELECT s.user_id, s.timezone, s.briefing_time, s.phone_verified_at IS NOT NULL AND s.whatsapp_enabled AS whatsapp,
      s.phone, s.email_enabled AS by_email, p.email, p.full_name, w.id AS workspace_id, w.slug
    FROM notification_settings s JOIN profiles p ON p.id = s.user_id
    JOIN LATERAL (
      SELECT w.id, w.slug FROM workspace_members m JOIN workspaces w ON w.id = m.workspace_id
      WHERE m.user_id = s.user_id ORDER BY w.id = s.workspace_id DESC NULLS LAST, m.joined_at LIMIT 1
    ) w ON true
    WHERE s.briefing_enabled AND s.briefing_next_at <= now() LIMIT 25`;
  for (const s of due) {
    // Moving the date first claims it: a second run finds nothing to do.
    const claimed = await sql`
      UPDATE notification_settings SET briefing_next_at = ${nextLocalTime(String(s.briefing_time).slice(0, 5), s.timezone)}
      WHERE user_id = ${s.user_id} AND briefing_next_at <= now() RETURNING user_id`;
    if (!claimed.length) continue;
    try {
      const body = await writeBriefing(s.user_id, s.workspace_id, s.timezone);
      await deliver(s as unknown as Recipient, { title: 'Your day', body, path: '/dashboard', label: 'Open today' });
    } catch (error) {
      console.error('[briefing]', error);
    }
  }
  return due.length;
}

/** Sends everything that is due. Returns when to run again, if at all. */
export async function dispatch(): Promise<number | null> {
  await removeOldGuests().catch((error) => console.error('[guests]', error));
  const sent = (await sendReminders()) + (await sendBriefings());
  const [row] = await sql`
    SELECT least(
      (SELECT min(remind_at) FROM reminders WHERE status = 'scheduled'),
      (SELECT min(briefing_next_at) FROM notification_settings WHERE briefing_enabled)
    ) AS next`;
  if (!row.next) return null;
  // More than one batch was waiting: come straight back for the rest.
  return Math.max(new Date(row.next).getTime(), Date.now() + (sent ? 1000 : 5000));
}

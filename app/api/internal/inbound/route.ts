import { NextResponse } from 'next/server';
import { takeQuota } from '@/lib/ai/guard';
import { fail } from '@/lib/api/http';
import { isInternal } from '@/lib/api/internal';
import { runAssistant } from '@/lib/assistant/run';
import { sql } from '@/lib/db/admin';

export const maxDuration = 60;

/** A WhatsApp message to Waw. Only verified numbers get an answer. */
export async function POST(req: Request) {
  if (!isInternal(req)) return fail('not_found', 404);
  const { from, text } = await req.json().catch(() => ({}));
  if (typeof from !== 'string' || typeof text !== 'string' || !text.trim()) return NextResponse.json({ reply: null });

  const [person] = await sql`
    SELECT s.user_id, s.timezone, m.workspace_id FROM notification_settings s
    JOIN LATERAL (
      SELECT workspace_id FROM workspace_members WHERE user_id = s.user_id
      ORDER BY workspace_id = s.workspace_id DESC NULLS LAST, joined_at LIMIT 1
    ) m ON true
    WHERE s.phone = ${from} AND s.phone_verified_at IS NOT NULL`;
  if (!person) return NextResponse.json({ reply: null });
  if (!(await takeQuota(person.user_id))) {
    return NextResponse.json({ reply: "You have reached today's limit. It resets tomorrow. Reminders still arrive." });
  }
  try {
    const { content } = await runAssistant({
      userId: person.user_id, workspaceId: person.workspace_id, timezone: person.timezone,
      text: text.trim().slice(0, 4000), source: 'whatsapp',
    });
    return NextResponse.json({ reply: content });
  } catch (error) {
    console.error('[inbound]', error);
    return NextResponse.json({ reply: 'Something went wrong on my side. Please try again in a minute.' });
  }
}

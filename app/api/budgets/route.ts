import { NextResponse } from 'next/server';
import { fail, memberOf } from '@/lib/api/http';
import { sql } from '@/lib/db/admin';
import { SPEND_CATEGORIES } from '@/lib/documents/types';

/** The signed-in person's spending limits, and the day their month begins. */
export async function GET(req: Request) {
  const member = await memberOf(new URL(req.url).searchParams.get('workspaceId'));
  if (member.error) return member.error;
  const [budgets, [prefs]] = await Promise.all([
    sql`SELECT category, currency, amount::float8 AS amount FROM budgets WHERE user_id = ${member.user.id} AND workspace_id = ${member.workspaceId}`,
    sql`SELECT month_starts_on FROM user_preferences WHERE user_id = ${member.user.id}`,
  ]);
  return NextResponse.json({ budgets, startDay: prefs?.month_starts_on ?? 1 });
}

/** Replaces the limits of one currency. Body: { workspaceId, currency, limits: { food: 500000 }, startDay } */
export async function PUT(req: Request) {
  const body = await req.json().catch(() => ({}));
  const member = await memberOf(body.workspaceId);
  if (member.error) return member.error;
  const { currency, startDay } = body;
  if (typeof currency !== 'string' || !/^[A-Z]{3}$/.test(currency) || !Number.isInteger(startDay) || startDay < 1 || startDay > 28) return fail('bad_request', 400);
  const limits = Object.entries((body.limits ?? {}) as Record<string, unknown>)
    .filter(([category, amount]) => category in SPEND_CATEGORIES && typeof amount === 'number' && amount >= 0.01 && amount < 1e13)
    .map(([category, amount]) => ({ category, amount }));
  const { id: userId } = member.user;
  await sql.transaction([
    sql`DELETE FROM budgets WHERE user_id = ${userId} AND workspace_id = ${member.workspaceId} AND currency = ${currency}`,
    sql`INSERT INTO budgets (user_id, workspace_id, category, currency, amount)
        SELECT ${userId}, ${member.workspaceId}, x.category, ${currency}, x.amount
        FROM jsonb_to_recordset(${JSON.stringify(limits)}::jsonb) AS x(category text, amount numeric)`,
    sql`INSERT INTO user_preferences (user_id, month_starts_on) VALUES (${userId}, ${startDay})
        ON CONFLICT (user_id) DO UPDATE SET month_starts_on = EXCLUDED.month_starts_on`,
  ] as Parameters<typeof sql.transaction>[0]);
  return NextResponse.json({ ok: true });
}

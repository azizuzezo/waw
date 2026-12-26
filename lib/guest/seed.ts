import 'server-only';
import { randomUUID } from 'node:crypto';
import { sql } from '@/lib/db/admin';
import { addDays, localDate, nextLocalTime } from '@/lib/notify/settings';
import { copyObject } from '@/lib/storage';

const paragraph = (text: string) => JSON.stringify({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] });
const longDate = (day: string) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(day));

/** Opens a space with an ordinary week in it. Returns its slug. */
export async function openGuestSpace(userId: string, timezone: string, ownTask?: string): Promise<string> {
  const today = localDate(new Date(), timezone);
  const [workspace, project, bill, habit] = [randomUUID(), randomUUID(), randomUUID(), randomUUID()];
  const slug = `guest-${workspace.slice(0, 8)}`;
  const due = addDays(today, 4);

  const tasks: [title: string, detail: string | null, due: string | null, priority: string][] = [
    ...(ownTask ? [[ownTask, null, today, 'high'] as [string, null, string, string]] : []),
    ['Renew my passport', 'It expires in March and I keep putting it off.', ownTask ? addDays(today, 1) : today, 'high'],
    ['Pay the electricity bill', null, due, 'high'],
    ['Reply to the landlord about the lease', 'He asked if we stay another year. We want to, at the same rent.', addDays(today, 2), 'medium'],
    ['Call grandma', null, addDays(today, 1), 'medium'],
    ['Compare health insurance plans', null, null, 'low'],
  ];

  await sql.transaction([
    sql`INSERT INTO workspaces (id, name, slug, owner_id) VALUES (${workspace}, 'Guest space', ${slug}, ${userId})`,
    sql`INSERT INTO workspace_members (workspace_id, user_id, role) VALUES (${workspace}, ${userId}, 'owner')`,
    sql`INSERT INTO projects (id, workspace_id, name, created_by) VALUES (${project}, ${workspace}, 'Home', ${userId})`,
    ...tasks.map(([title, detail, day, priority]) => sql`
      INSERT INTO tasks (workspace_id, project_id, title, description, description_text, status, priority, due_date, created_by, assignee_id)
      VALUES (${workspace}, ${project}, ${title}, ${detail && paragraph(detail)}::jsonb, ${detail}, 'todo', ${priority}::task_priority, ${day}, ${userId}, ${userId})`),
    sql`INSERT INTO documents (id, workspace_id, created_by, status, title, category, summary, facts, dates, tables, amount, currency, spend_category, body, file_name, mime_type)
      VALUES (${bill}, ${workspace}, ${userId}, 'ready', 'Electricity bill (sample)', 'bill',
        ${`Pay INR 1,840 before ${longDate(due)}. After that a late fee of INR 100 is added.`},
        ${JSON.stringify([{ label: 'Customer', value: 'Meera Nair' }, { label: 'Consumer no.', value: '0042 7781 09' }])}::jsonb,
        ${JSON.stringify([{ label: 'Payment due', date: due, remind_days_before: 1 }])}::jsonb,
        ${JSON.stringify([[['Charge', 'Units', 'Amount (INR)'], ['Energy charge', '212', '1,484.00'], ['Fixed charge', '1', '150.00'], ['Electricity duty', '', '206.00']]])}::jsonb,
        1840, 'INR', 'home',
        ${`Example Electricity Board\nSample bill, not a real account\nCustomer: Meera Nair\nConsumer no.: 0042 7781 09\nEnergy charge | 212 | 1,484.00\nFixed charge | 1 | 150.00\nElectricity duty | | 206.00\nTotal to pay: INR 1,840.00\nPay before ${longDate(due)}\nA late fee of INR 100 is added after this date.`},
        'sample-bill.webp', 'image/webp')`,
    sql`INSERT INTO habits (id, user_id, workspace_id, title, small, per_week, started_on)
      VALUES (${habit}, ${userId}, ${workspace}, 'Walk for 20 minutes', 'Put on your shoes and walk to the corner', 5, ${addDays(today, -6)})`,
    ...[-4, -3, -1].map((n) => sql`INSERT INTO habit_checks (habit_id, user_id, day) VALUES (${habit}, ${userId}, ${addDays(today, n)})`),
    sql`INSERT INTO events (workspace_id, created_by, title, start_at, end_at, all_day, recurrence)
      SELECT ${workspace}, ${userId}, 'Dinner with Priya', t, t + interval '90 minutes', false, 'none' FROM (SELECT ${nextLocalTime('19:00', timezone)}::timestamptz AS t) x`,
    sql`INSERT INTO notification_settings (user_id, workspace_id, timezone) VALUES (${userId}, ${workspace}, ${timezone}) ON CONFLICT (user_id) DO NOTHING`,
  ]);
  // The space works without the picture, so a failed copy is only logged.
  await copyObject('attachments', 'samples/bill.webp', `documents/${bill}`).catch((error) => console.error('[guest] sample', error));
  return slug;
}

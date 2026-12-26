import 'server-only';
import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import { sql } from '@/lib/db/admin';
import { deleteObject } from '@/lib/storage';
import { GUEST_DAYS, GUEST_DOMAIN } from './shared';

const PER_VISITOR = 100; // an office or a classroom can share one address
const PER_DAY = 1500;

/** Credentials for one new guest, or null when too many were opened today. */
export async function guestTicket(address: string): Promise<{ email: string; password: string } | null> {
  const visitor = createHmac('sha256', process.env.NEON_AUTH_COOKIE_SECRET!).update(`guest:${address}`).digest('base64url').slice(0, 22);
  const email = `${randomUUID()}@${GUEST_DOMAIN}`;
  const [row] = await sql`
    INSERT INTO guest_tickets (email, visitor)
    SELECT ${email}, ${visitor} FROM (
      SELECT count(*) AS total, count(*) FILTER (WHERE visitor = ${visitor}) AS own FROM guest_tickets WHERE created_at > now() - interval '1 day'
    ) today WHERE own < ${PER_VISITOR} AND total < ${PER_DAY}
    RETURNING email`;
  // Nobody ever types this password: the session cookie is all a guest has.
  return row ? { email, password: randomBytes(32).toString('base64url') } : null;
}

/** True if Waw itself asked for this guest account a moment ago. */
export async function hasTicket(email: string): Promise<boolean> {
  const [row] = await sql`SELECT 1 FROM guest_tickets WHERE email = ${email.toLowerCase()} AND created_at > now() - interval '2 minutes'`;
  return !!row;
}

/** Deletes guests after a week, with their files. The rest cascades from the account. */
export async function removeOldGuests() {
  const old = await sql`
    SELECT id, ARRAY(SELECT d.id FROM documents d WHERE d.created_by = u.id) AS documents,
      ARRAY(SELECT a.storage_path FROM task_attachments a WHERE a.uploaded_by = u.id) AS attachments
    FROM neon_auth."user" u
    WHERE email LIKE ${`%@${GUEST_DOMAIN}`} AND "createdAt" < now() - make_interval(days => ${GUEST_DAYS}) LIMIT 20`;
  for (const guest of old) {
    const files = [...guest.documents.map((id: string) => `documents/${id}`), ...guest.attachments];
    await Promise.allSettled(files.map((key: string) => deleteObject('attachments', key)));
    await sql`DELETE FROM neon_auth."user" WHERE id = ${guest.id}`;
  }
  await sql`DELETE FROM guest_tickets WHERE created_at < now() - interval '2 days'`;
}

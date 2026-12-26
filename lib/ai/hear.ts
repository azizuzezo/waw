import 'server-only';
import { sql } from '@/lib/db/admin';
import { dictate, transcribe } from './sarvam';

/** Names the person is likely to say: people and projects in their workspaces. */
async function knownNames(userId: string): Promise<string[]> {
  const rows = await sql`
    WITH mine AS (SELECT workspace_id FROM workspace_members WHERE user_id = ${userId})
    SELECT DISTINCT full_name AS name FROM profiles JOIN workspace_members m ON m.user_id = profiles.id WHERE m.workspace_id IN (SELECT * FROM mine) AND full_name <> 'Guest'
    UNION SELECT name FROM projects WHERE workspace_id IN (SELECT * FROM mine) AND status = 'active' LIMIT 100`;
  return rows.map((r) => String(r.name ?? '').trim().slice(0, 64)).filter(Boolean);
}

/** What the person meant, by Dictate. Saaras takes over with their exact words if that fails. */
export async function understand(audio: File, userId: string): Promise<{ text: string; language: string | null }> {
  return dictate(audio, await knownNames(userId)).catch(async (error) => {
    console.error('[hear] dictate', error);
    return { text: await transcribe(audio), language: null };
  });
}

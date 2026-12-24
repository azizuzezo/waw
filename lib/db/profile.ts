import 'server-only';
import { sql } from './admin';

/** Creates the user's profile row on first sign-in. */
export async function ensureProfile(userId: string) {
  await sql`SELECT ensure_profile(${userId}::uuid)`;
}

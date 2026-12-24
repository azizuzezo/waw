import 'server-only';
import { neon } from '@neondatabase/serverless';

/**
 * Owner connection: bypasses row level security. Server only, and only after
 * the caller has been authorized (API key, admin check, or their own row).
 */
export const sql = neon(process.env.DATABASE_URL!);

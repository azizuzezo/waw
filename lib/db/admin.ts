import 'server-only';
import { neon, type NeonQueryFunction } from '@neondatabase/serverless';

/**
 * Owner connection: bypasses row level security. Server only, and only after
 * the caller has been authorized (API key, admin check, or their own row).
 */
let client: NeonQueryFunction<false, false> | undefined;

// Connects on first use, so a build does not need the database URL.
export const sql = (strings: TemplateStringsArray, ...values: unknown[]) =>
  (client ??= neon(process.env.DATABASE_URL!))(strings, ...values);

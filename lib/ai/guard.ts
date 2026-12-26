import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { sql } from '@/lib/db/admin';

const DAILY_LIMIT = 60;

/** Counts one AI request; false once the user is over today's limit. */
export async function takeQuota(userId: string): Promise<boolean> {
  const [row] = await sql`
    INSERT INTO ai_usage AS u (user_id, day) VALUES (${userId}, current_date)
    ON CONFLICT (user_id, day) DO UPDATE SET requests = u.requests + 1
    RETURNING requests`;
  return row.requests <= DAILY_LIMIT;
}

/** Features that cost far more than one request: a day's share per person, and for everyone together. */
const FEATURES = {
  legwork: { each: 6, all: 250 },
  dub: { each: 3, all: 40 },
  call: { each: 4, all: 60 },
};

/** Counts one use of a costly feature; false once a limit is reached. */
export async function takeFeature(userId: string, feature: keyof typeof FEATURES): Promise<boolean> {
  const { each, all } = FEATURES[feature];
  const [row] = await sql`
    INSERT INTO feature_usage AS u (user_id, feature, day)
    SELECT ${userId}, ${feature}, current_date
    WHERE (SELECT COALESCE(sum(requests), 0) FROM feature_usage WHERE feature = ${feature} AND day = current_date) < ${all}
    ON CONFLICT (user_id, feature, day) DO UPDATE SET requests = u.requests + 1
    RETURNING requests`;
  return !!row && row.requests <= each;
}

// Job IDs go to the browser and back, so they are signed for one user:
// nobody can read another person's document by guessing or reusing an ID.
const sign = (jobId: string, userId: string) =>
  createHmac('sha256', process.env.NEON_AUTH_COOKIE_SECRET!).update(`job:${userId}:${jobId}`).digest('base64url');

export const sealJob = (jobId: string, userId: string) => `${jobId}.${sign(jobId, userId)}`;

export function openJob(token: string, userId: string): string | null {
  const dot = token.lastIndexOf('.');
  if (dot < 1) return null;
  const jobId = token.slice(0, dot);
  const given = Buffer.from(token.slice(dot + 1));
  const expected = Buffer.from(sign(jobId, userId));
  return given.length === expected.length && timingSafeEqual(given, expected) ? jobId : null;
}

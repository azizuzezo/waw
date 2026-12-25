import 'server-only';
import { createHash, timingSafeEqual } from 'node:crypto';

const digest = (value: string) => createHash('sha256').update(value).digest();

/** True for calls from our own Worker, which knows ENGINE_SECRET. */
export function isInternal(req: Request): boolean {
  const secret = process.env.ENGINE_SECRET;
  return !!secret && timingSafeEqual(digest(req.headers.get('authorization') ?? ''), digest(`Bearer ${secret}`));
}

import { NextResponse } from 'next/server';
import { fail } from '@/lib/api/http';
import { isInternal } from '@/lib/api/internal';
import { dispatch } from '@/lib/notify/dispatch';

export const maxDuration = 60;

/** Called by the hub's alarm: sends what is due and says when to come back. */
export async function POST(req: Request) {
  if (!isInternal(req)) return fail('not_found', 404);
  return NextResponse.json({ next: await dispatch() });
}

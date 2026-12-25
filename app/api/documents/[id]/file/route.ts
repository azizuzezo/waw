import { NextResponse } from 'next/server';
import { fail, UUID } from '@/lib/api/http';
import { createClient } from '@/lib/db/server';
import { presignDownload } from '@/lib/storage';

type Ctx = { params: Promise<{ id: string }> };

/** Opens the original file for people who may see the document. */
export async function GET(_req: Request, { params }: Ctx) {
  const { id } = await params;
  const db = await createClient();
  const { data } = UUID.test(id) ? await db.from('documents').select('id').eq('id', id).maybeSingle() : { data: null };
  if (!data) return fail('not_found', 404);
  return new NextResponse(null, {
    status: 302,
    headers: { Location: await presignDownload('attachments', `documents/${id}`), 'Cache-Control': 'private, no-store' },
  });
}

/** Cancels the document (soft). Deleting it for good needs an admin's approval. */
export async function DELETE(_req: Request, { params }: Ctx) {
  const { id } = await params;
  const db = await createClient();
  const { data } = UUID.test(id)
    ? await db.from('documents').update({ cancelled_at: new Date().toISOString() }).eq('id', id).select('id')
    : { data: null };
  if (!data?.length) return fail('not_found', 404);
  return NextResponse.json({ ok: true, cancelled: true });
}

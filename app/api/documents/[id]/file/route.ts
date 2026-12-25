import { NextResponse } from 'next/server';
import { fail, UUID } from '@/lib/api/http';
import { createClient } from '@/lib/db/server';
import { deleteObject, presignDownload } from '@/lib/storage';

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

/** Deletes the document and its file. The row's policy allows only its owner. */
export async function DELETE(_req: Request, { params }: Ctx) {
  const { id } = await params;
  const db = await createClient();
  const { data } = UUID.test(id) ? await db.from('documents').delete().eq('id', id).select('id') : { data: null };
  if (!data?.length) return fail('not_found', 404);
  await deleteObject('attachments', `documents/${id}`);
  return NextResponse.json({ ok: true });
}

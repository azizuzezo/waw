import { NextResponse } from 'next/server';
import { sealJob, takeQuota } from '@/lib/ai/guard';
import { FILE_TYPES, MAX_FILE_BYTES } from '@/lib/ai/message-types';
import { startParse } from '@/lib/ai/sarvam';
import { fail, memberOf } from '@/lib/api/http';
import { sql } from '@/lib/db/admin';
import { DOCUMENT_COLUMNS } from '@/lib/documents/types';
import { putObject } from '@/lib/storage';

export const maxDuration = 60;

/** Stores a scan or file and starts reading it with Sarvam Document AI. */
export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  const member = await memberOf(form?.get('workspaceId'));
  if (member.error) return member.error;
  const { db, user, workspaceId } = member;

  const file = form?.get('file');
  if (!(file instanceof File) || !FILE_TYPES.includes(file.type)) return fail('unsupported_file', 400);
  if (file.size === 0 || file.size > MAX_FILE_BYTES) return fail('file_too_large', 413);
  if (!(await takeQuota(user.id))) return fail('daily_limit', 429);

  const { data: row, error } = await db.from('documents').insert({
    workspace_id: workspaceId, created_by: user.id, title: file.name.slice(0, 120), file_name: file.name.slice(0, 200),
    mime_type: file.type, size_bytes: file.size,
  }).select(DOCUMENT_COLUMNS).single();
  if (error || !row) return fail('save_failed', 500);
  const { id } = row as unknown as { id: string };
  try {
    const [job] = await Promise.all([startParse(file), putObject('attachments', `documents/${id}`, file)]);
    // The job is stored, so reading continues if the person leaves and comes back.
    await sql`UPDATE documents SET job = ${sealJob(job, user.id)} WHERE id = ${id}`;
    return NextResponse.json(row, { status: 201 });
  } catch (cause) {
    console.error('[documents]', cause);
    await db.from('documents').update({ cancelled_at: new Date().toISOString() }).eq('id', id);
    return fail('read_failed', 502);
  }
}

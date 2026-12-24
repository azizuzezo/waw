import { NextResponse } from 'next/server';
import { createClient } from '@/lib/db/server';
import { deleteObject, presignDownload, presignUpload } from '@/lib/storage';

type Ctx = { params: Promise<{ bucket: string; path: string[] }> };

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
const MB = 1024 * 1024;

const notFound = () => NextResponse.json({ error: 'Not found' }, { status: 404 });

/**
 * Keys are "<user id>/<file>" in avatars and "<task id>/<file>" in
 * attachments, so the first segment says who may touch the object.
 */
async function authorize({ params }: Ctx) {
  const { bucket, path } = await params;
  const [owner, file, ...rest] = path;
  if (!UUID.test(owner) || !file || rest.length || !['avatars', 'attachments'].includes(bucket)) return null;

  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return null;

  if (bucket === 'avatars') {
    if (owner !== user.id) return null;
  } else {
    // Row level security returns the task only to members of its workspace.
    const { data: task } = await db.from('tasks').select('id').eq('id', owner).maybeSingle();
    if (!task) return null;
  }
  return { db, user, bucket, key: `${owner}/${file}` };
}

export async function GET(_req: Request, ctx: Ctx) {
  const access = await authorize(ctx);
  if (!access) return notFound();
  return new NextResponse(null, {
    status: 302,
    headers: { Location: await presignDownload(access.bucket, access.key), 'Cache-Control': 'private, no-store' },
  });
}

export async function POST(req: Request, ctx: Ctx) {
  const access = await authorize(ctx);
  if (!access) return notFound();
  const { contentType } = await req.json().catch(() => ({}));
  if (typeof contentType !== 'string' || (access.bucket === 'avatars' && !IMAGE_TYPES.includes(contentType))) {
    return NextResponse.json({ error: 'Unsupported file type' }, { status: 400 });
  }
  const max = access.bucket === 'avatars' ? 2 * MB : 25 * MB;
  return NextResponse.json(await presignUpload(access.bucket, access.key, contentType, max));
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const access = await authorize(ctx);
  if (!access) return notFound();
  if (access.bucket === 'attachments') {
    // Deleting the row first lets its policy decide: uploader or admin only.
    const { data } = await access.db
      .from('task_attachments').delete().eq('storage_path', access.key).select('id');
    if (!data?.length) return notFound();
  }
  await deleteObject(access.bucket, access.key);
  return NextResponse.json({ ok: true });
}

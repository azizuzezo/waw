import { createHash } from 'crypto';
import { NextResponse } from 'next/server';
import { sql } from '@/lib/db/admin';

function hashApiKey(key: string): string {
  return createHash('sha256').update(key).digest('hex');
}

export interface ApiKeyContext {
  workspaceId: string;
  workspaceSlug: string;
  keyId: string;
  /** The admin who created the key; records created through it are attributed to them. */
  createdBy: string | null;
}

/**
 * Resolves the `Authorization: Bearer <key>` header on a /api/v1/* request
 * to the workspace it belongs to. Returns null for anything invalid or
 * revoked; callers should respond 401.
 */
export async function resolveApiKey(request: Request): Promise<ApiKeyContext | null> {
  const header = request.headers.get('authorization');
  if (!header?.startsWith('Bearer ')) return null;
  const key = header.slice(7).trim();
  if (!key) return null;

  const [row] = await sql`
    UPDATE api_keys k SET last_used_at = now()
    FROM workspaces w
    WHERE k.key_hash = ${hashApiKey(key)} AND k.revoked_at IS NULL AND w.id = k.workspace_id
    RETURNING k.id, k.workspace_id, k.created_by, w.slug`;
  if (!row) return null;
  return { workspaceId: row.workspace_id, workspaceSlug: row.slug, keyId: row.id, createdBy: row.created_by };
}

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type',
};

export function corsJson(body: unknown, init?: ResponseInit) {
  return NextResponse.json(body, {
    ...init,
    headers: { ...CORS_HEADERS, ...(init?.headers || {}) },
  });
}

export function corsOptionsResponse() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export function unauthorized() {
  return corsJson({ error: 'Invalid or missing API key. Pass it as "Authorization: Bearer <key>".' }, { status: 401 });
}

export function serverError(where: string, error: unknown) {
  console.error(`[${where}]`, error);
  return corsJson({ error: 'Internal server error. Please contact support.' }, { status: 500 });
}

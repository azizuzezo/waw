import 'server-only';
import { sql } from '@/lib/db/admin';
import { deleteObject } from '@/lib/storage';
import type { DeletionResourceType } from '@/types';

export const DELETION_TYPES: DeletionResourceType[] = ['task', 'project', 'note', 'document', 'event'];

export const isDeletionType = (v: unknown): v is DeletionResourceType =>
  typeof v === 'string' && (DELETION_TYPES as string[]).includes(v);

/** The row's title, if it exists in this workspace. */
export async function resourceTitle(workspaceId: string, type: DeletionResourceType, id: string): Promise<string | null> {
  switch (type) {
    case 'task': {
      const [row] = await sql`SELECT title FROM tasks WHERE id = ${id} AND workspace_id = ${workspaceId}`;
      return row?.title ?? null;
    }
    case 'project': {
      const [row] = await sql`SELECT name AS title FROM projects WHERE id = ${id} AND workspace_id = ${workspaceId}`;
      return row?.title ?? null;
    }
    case 'note': {
      const [row] = await sql`SELECT COALESCE(NULLIF(title, ''), 'Untitled') AS title FROM notes WHERE id = ${id} AND workspace_id = ${workspaceId}`;
      return row?.title ?? null;
    }
    case 'document': {
      const [row] = await sql`SELECT title FROM documents WHERE id = ${id} AND workspace_id = ${workspaceId}`;
      return row?.title ?? null;
    }
    case 'event': {
      const [row] = await sql`SELECT title FROM events WHERE id = ${id} AND workspace_id = ${workspaceId}`;
      return row?.title ?? null;
    }
  }
}

/** Hard delete, only after an admin approved it (or an admin asked directly). */
export async function deleteResource(workspaceId: string, type: DeletionResourceType, id: string): Promise<boolean> {
  switch (type) {
    case 'task': {
      const rows = await sql`DELETE FROM tasks WHERE id = ${id} AND workspace_id = ${workspaceId} RETURNING id`;
      return rows.length > 0;
    }
    case 'project': {
      const rows = await sql`DELETE FROM projects WHERE id = ${id} AND workspace_id = ${workspaceId} RETURNING id`;
      return rows.length > 0;
    }
    case 'note': {
      const rows = await sql`DELETE FROM notes WHERE id = ${id} AND workspace_id = ${workspaceId} RETURNING id`;
      return rows.length > 0;
    }
    case 'document': {
      const rows = await sql`DELETE FROM documents WHERE id = ${id} AND workspace_id = ${workspaceId} RETURNING id`;
      if (rows.length) await deleteObject('attachments', `documents/${id}`).catch(() => {});
      return rows.length > 0;
    }
    case 'event': {
      const rows = await sql`DELETE FROM events WHERE id = ${id} AND workspace_id = ${workspaceId} RETURNING id`;
      return rows.length > 0;
    }
  }
}

/** The caller's role in a workspace, read with the owner connection. */
export async function workspaceRole(workspaceId: string, userId: string): Promise<string | null> {
  const [row] = await sql`SELECT role FROM workspace_members WHERE workspace_id = ${workspaceId} AND user_id = ${userId}`;
  return row?.role ?? null;
}

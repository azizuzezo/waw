import { NextResponse } from 'next/server';
import { createClient } from '@/lib/db/server';
import { isGuest } from '@/lib/guest/shared';
import { APP_URL, emailConfigured, sendEmail } from '@/lib/email';

interface InvitePayload {
  token?: string;
}

interface InvitationRow {
  email: string;
  token: string;
  workspace_id: string;
  workspace: { name: string } | null;
}

interface MemberRow {
  workspace_id: string;
  role: string;
}

/**
 * Sends workspace-invitation emails.
 *
 * Only trusts invitation tokens: email, workspace name, and inviter name are
 * always read back from the database, never from the request body, and RLS
 * ("Members can view invitations for their workspace") means a caller who
 * isn't a member of the invitation's workspace can't even see the row. We
 * additionally require the caller to be an admin/owner of that workspace,
 * matching the "Admins can create invitations" policy the row was born under.
 */
export async function POST(request: Request) {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (isGuest(user.email)) return NextResponse.json({ error: 'guest' }, { status: 403 });

  if (!emailConfigured()) {
    return NextResponse.json({ error: 'Email not configured', sent: 0 }, { status: 200 });
  }

  let body: { invitations: InvitePayload[] };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid body' }, { status: 400 });
  }

  const tokens = Array.isArray(body.invitations)
    ? [...new Set(body.invitations.map((inv) => inv.token).filter((t): t is string => Boolean(t)))]
    : [];
  if (tokens.length === 0) {
    return NextResponse.json({ error: 'No invitations' }, { status: 400 });
  }

  const { data: inviteRows } = await db
    .from('workspace_invitations')
    .select('email, token, workspace_id, workspace:workspaces(name)')
    .in('token', tokens)
    .is('accepted_at', null) as { data: InvitationRow[] | null };

  if (!inviteRows || inviteRows.length === 0) {
    return NextResponse.json({ error: 'No pending invitations found for the given tokens' }, { status: 404 });
  }

  const workspaceIds = [...new Set(inviteRows.map((row) => row.workspace_id))];
  const { data: memberRows } = await db
    .from('workspace_members')
    .select('workspace_id, role')
    .eq('user_id', user.id)
    .in('workspace_id', workspaceIds) as { data: MemberRow[] | null };

  const adminWorkspaceIds = new Set(
    (memberRows || [])
      .filter((m) => m.role === 'owner' || m.role === 'admin')
      .map((m) => m.workspace_id)
  );

  const { data: profile } = await db
    .from('profiles')
    .select('full_name, email')
    .eq('id', user.id)
    .single();
  const inviterName = profile?.full_name || profile?.email || 'Teammate';

  const sendable = inviteRows.filter((row) => adminWorkspaceIds.has(row.workspace_id));
  if (sendable.length === 0) {
    return NextResponse.json({ error: 'Not an admin of the invitation workspace' }, { status: 403 });
  }

  const results = await Promise.allSettled(
    sendable.map((row) =>
      sendEmail({
        to: row.email,
        subject: `${inviterName} invited you to ${row.workspace?.name || 'a workspace'} on Waw`,
        body: 'Accept the invitation to see the team\'s tasks, calendar and notes.\n\nSign in with the Google account for this email address.',
        action: { label: 'Accept invitation', url: `${APP_URL}/invite/${row.token}` },
      })
    )
  );

  const sent = results.filter((r) => r.status === 'fulfilled').length;
  const failures = results.filter((r): r is PromiseRejectedResult => r.status === 'rejected');

  if (failures.length > 0) {
    console.error('[invitations/send] failed:', failures.map((r) => r.reason));
  }

  return NextResponse.json({ sent, failed: failures.length });
}

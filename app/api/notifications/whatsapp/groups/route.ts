import { NextResponse } from 'next/server';
import { createClient } from '@/lib/db/server';
import { listWhatsAppGroups, whatsappRelayConfigured } from '@/lib/whatsapp/relay';

/**
 * Lists WhatsApp groups joined by the official DuaCincin number so a
 * workspace admin can pick the notification group in Settings.
 */
export async function GET(request: Request) {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const workspaceId = new URL(request.url).searchParams.get('workspaceId') || '';
  if (!workspaceId) return NextResponse.json({ groups: [], configured: whatsappRelayConfigured() });

  const { data: membership } = await db
    .from('workspace_members')
    .select('role')
    .eq('workspace_id', workspaceId)
    .eq('user_id', user.id)
    .maybeSingle();
  const role = (membership as { role?: string } | null)?.role;
  if (role !== 'admin' && role !== 'owner') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  if (!whatsappRelayConfigured()) {
    return NextResponse.json({ groups: [], configured: false });
  }

  const groups = await listWhatsAppGroups();
  return NextResponse.json({ groups, configured: true });
}

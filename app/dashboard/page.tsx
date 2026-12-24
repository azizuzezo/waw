import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/db/server';
import { ensureProfile } from '@/lib/db/profile';
import { NOINDEX } from '@/lib/seo';

// Entry point after login / OAuth. Resolves the user's workspace and forwards
// to the real slug-scoped dashboard route, or to onboarding if they have none.
export const dynamic = 'force-dynamic';
export const metadata: Metadata = NOINDEX;

export default async function DashboardEntry() {
  const db = await createClient();
  const {
    data: { user },
  } = await db.auth.getUser();

  if (!user) redirect('/login');
  await ensureProfile(user.id);

  const { data } = await db
    .from('workspace_members')
    .select('joined_at, workspaces(slug)')
    .eq('user_id', user.id)
    .order('joined_at', { ascending: true })
    .limit(1);

  const slug = (data?.[0] as { workspaces?: { slug?: string } } | undefined)?.workspaces?.slug;

  if (slug) redirect(`/${slug}/dashboard`);
  redirect('/welcome');
}

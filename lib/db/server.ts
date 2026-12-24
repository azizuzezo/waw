import 'server-only';
import { NeonPostgrestClient, fetchWithToken } from '@neon/postgrest-js';
import { auth } from '@/lib/auth/server';
import { toAuthUser } from './types';

/** Request-scoped database client that acts as the signed-in user (RLS applies). */
export async function createClient() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rest = new NeonPostgrestClient<any>({
    dataApiUrl: process.env.NEON_DATA_API_URL!,
    options: {
      global: {
        fetch: fetchWithToken(async () => (await auth.token()).data?.token ?? null),
      },
    },
  });
  return Object.assign(rest, {
    auth: {
      async getUser() {
        const { data } = await auth.getSession();
        return { data: { user: toAuthUser(data?.user) } };
      },
    },
  });
}

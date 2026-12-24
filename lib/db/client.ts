'use client';

import { NeonPostgrestClient, fetchWithToken } from '@neon/postgrest-js';
import { toAuthUser } from './types';
import { storage } from './storage-client';

/**
 * Browser database client. Queries go straight to the Neon Data API with the
 * user's short-lived JWT, and row level security decides what they can see.
 */

let token: { value: string; expiresAt: number } | null = null;
let pending: Promise<string | null> | null = null;

async function getToken(): Promise<string | null> {
  if (token && token.expiresAt - 30_000 > Date.now()) return token.value;
  pending ??= (async () => {
    try {
      const res = await fetch('/api/auth/token');
      const value: string | undefined = res.ok ? (await res.json())?.token : undefined;
      if (!value) return null;
      const payload = JSON.parse(atob(value.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      token = { value, expiresAt: payload.exp * 1000 };
      return value;
    } finally {
      pending = null;
    }
  })();
  return pending;
}

const auth = {
  async getUser() {
    const res = await fetch('/api/auth/get-session');
    const session = res.ok ? await res.json() : null;
    return { data: { user: toAuthUser(session?.user) } };
  },
  async signOut() {
    token = null;
    const res = await fetch('/api/auth/sign-out', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    });
    if (!res.ok) throw new Error('Sign out failed');
  },
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const rest = new NeonPostgrestClient<any>({
  dataApiUrl: process.env.NEXT_PUBLIC_NEON_DATA_API_URL!,
  options: { global: { fetch: fetchWithToken(getToken) } },
});

const client = Object.assign(rest, { auth, storage });

export function createClient() {
  return client;
}

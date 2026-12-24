/** The signed-in user, in the shape the pages expect. */
export interface AuthUser {
  id: string;
  email: string;
  emailVerified: boolean;
  user_metadata: { full_name: string | null; avatar_url: string | null };
}

interface SessionUser {
  id: string;
  email: string;
  emailVerified?: boolean;
  name?: string | null;
  image?: string | null;
}

export function toAuthUser(user: SessionUser | null | undefined): AuthUser | null {
  if (!user) return null;
  return {
    id: user.id,
    email: user.email,
    emailVerified: !!user.emailVerified,
    user_metadata: { full_name: user.name || null, avatar_url: user.image || null },
  };
}

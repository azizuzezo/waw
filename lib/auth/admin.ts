import 'server-only';
import { auth } from './server';

/**
 * The signed-in user if they are a site admin (ADMIN_EMAILS), else null.
 * Requires a verified email, since anyone can sign up with any address.
 */
export async function getSiteAdmin() {
  const allowed = (process.env.ADMIN_EMAILS || '').toLowerCase().split(',').map((e) => e.trim()).filter(Boolean);
  const { data } = await auth.getSession();
  const user = data?.user;
  return user?.emailVerified && allowed.includes(user.email.toLowerCase()) ? user : null;
}

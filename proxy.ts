import { NextResponse, type NextRequest } from 'next/server';
import { auth } from '@/lib/auth/server';

const requireSession = auth.middleware({ loginUrl: '/login' });

const WORKSPACE_PAGE = /^\/[^/]+\/(dashboard|ask|tools|documents|reminders|habits|projects|tasks|calendar|notes|team|settings)(\/|$)/;
const SIGNED_OUT_PAGES = ['/', '/login', '/try'];
// Google sends people back with this parameter; the middleware trades it for a session.
const SESSION_VERIFIER = 'neon_auth_session_verifier';

export async function proxy(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;

  const returningFromGoogle = searchParams.has(SESSION_VERIFIER);
  if (returningFromGoogle || pathname === '/dashboard' || pathname === '/welcome' || WORKSPACE_PAGE.test(pathname)) {
    const response = await requireSession(request);
    const location = response.headers.get('location');
    if (location && new URL(location, request.url).pathname === '/login') {
      const login = new URL('/login', request.url);
      login.searchParams.set('redirectTo', pathname);
      return NextResponse.redirect(login);
    }
    return response;
  }

  // Signed-in visitors skip the marketing home and the sign-in pages.
  if (SIGNED_OUT_PAGES.includes(pathname) && !searchParams.has('error')) {
    const { data } = await auth.getSession();
    if (data?.user) return NextResponse.redirect(new URL('/dashboard', request.url));
  }
  return NextResponse.next();
}

export const config = {
  // Everything except API routes, Next internals and static files.
  matcher: ['/((?!api|engine|_next/static|_next/image|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml|mp4|webmanifest)$).*)'],
};

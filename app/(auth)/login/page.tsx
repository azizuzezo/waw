'use client';

import Link from 'next/link';
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { Spinner } from '@/components/ui/spinner';
import { useT } from '@/lib/i18n/useT';

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <Login />
    </Suspense>
  );
}

/** Sign-in and sign-up are the same step: Google creates the account if needed. */
function Login() {
  const t = useT('auth');
  const params = useSearchParams();
  const [loading, setLoading] = useState(false);
  const failed = params.has('error');

  useEffect(() => {
    if (failed) toast.error(t('loginErrorToast'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [failed]);

  const signIn = async () => {
    setLoading(true);
    // Only same-site paths, so a crafted link can't redirect somewhere else.
    const wanted = params.get('redirectTo') ?? '';
    const next = /^\/(?![/\\])/.test(wanted) ? wanted : '/dashboard';
    try {
      const res = await fetch('/api/auth/sign-in/social', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: 'google',
          callbackURL: `${window.location.origin}${next}`,
          errorCallbackURL: `${window.location.origin}/login`,
        }),
      });
      const { url } = await res.json();
      if (!res.ok || !url) throw new Error('No sign-in URL');
      window.location.href = url;
    } catch {
      toast.error(t('loginErrorToast'));
      setLoading(false);
    }
  };

  return (
    <div>
      <h1 className="display text-5xl sm:text-6xl">{t('loginHeading')}</h1>
      <p className="mt-4 text-lg leading-snug text-muted-foreground">{t('loginSubheading')}</p>
      <button
        type="button"
        onClick={signIn}
        disabled={loading}
        className="mt-9 flex h-16 w-full items-center justify-center gap-3.5 rounded-2xl border-2 border-foreground bg-background text-lg font-semibold transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-60"
      >
        {loading ? <Spinner /> : <GoogleMark />}
        {loading ? t('loginSubmittingLabel') : t('loginSubmitLabel')}
      </button>
      <Link href="/try" className="mt-3 flex h-16 w-full items-center justify-center rounded-2xl bg-secondary text-lg font-semibold transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">Try it without an account</Link>
      <p className="mt-5 text-sm text-muted-foreground">
        {t('termsAgreementPrefix')}{' '}
        <Link href="/terms-of-service" className="underline underline-offset-2 hover:text-foreground">{t('termsOfServiceLink')}</Link>
        {' '}{t('andConnector')}{' '}
        <Link href="/privacy-policy" className="underline underline-offset-2 hover:text-foreground">{t('privacyPolicyLink')}</Link>.
      </p>
    </div>
  );
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden>
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

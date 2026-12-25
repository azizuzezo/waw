'use client';

import { useState } from 'react';
import { SiteFooter } from '@/components/landing/SiteFooter';
import { MarketingHeader } from '@/components/marketing/MarketingHeader';
import { Block } from '@/components/ui/block';
import { Button } from '@/components/ui/button';
import { Field, fieldClass } from '@/components/ui/field';
import { Input } from '@/components/ui/input';

export default function ContactPage() {
  const [state, setState] = useState<'idle' | 'busy' | 'sent' | 'failed'>('idle');
  const send = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = Object.fromEntries(new FormData(e.currentTarget));
    setState('busy');
    try {
      const res = await fetch('/api/support/ticket', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
      setState(res.ok ? 'sent' : 'failed');
    } catch {
      setState('failed');
    }
  };
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <MarketingHeader />
      <main className="mx-auto grid w-full max-w-[92rem] flex-1 content-start gap-x-14 gap-y-10 px-4 pb-24 pt-10 sm:px-8 sm:pt-16 lg:grid-cols-2">
        <div>
          <h1 className="text-5xl display sm:text-7xl lg:text-[5.5rem]">Write to us</h1>
          <p className="mt-5 max-w-md text-[17px] leading-relaxed text-muted-foreground">A bug, an idea or a question. It goes to the person who builds Waw. You can also email <a href="mailto:hello@waw.ai.id" className="font-semibold text-primary hover:underline">hello@waw.ai.id</a>.</p>
        </div>
        {state === 'sent' ? <p role="status" className="tone-mint self-start rounded-4xl p-8 text-3xl font-extrabold leading-tight tracking-[-0.035em]">Sent. The answer comes to your email.</p> : (
          <Block tone="sun"><form onSubmit={send} className="space-y-4">
            <Field label="Your name" htmlFor="name"><Input id="name" name="name" required maxLength={100} autoComplete="name" /></Field>
            <Field label="Email for the answer" htmlFor="email"><Input id="email" name="email" type="email" required maxLength={200} autoComplete="email" /></Field>
            <Field label="Message" htmlFor="question"><textarea id="question" name="question" required maxLength={4000} rows={6} className={fieldClass} /></Field>
            {state === 'failed' && <p role="alert" className="text-sm font-medium text-destructive">It could not be sent. Please email hello@waw.ai.id instead.</p>}
            <Button type="submit" size="xl" loading={state === 'busy'}>Send message</Button>
          </form></Block>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}

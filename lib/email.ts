import 'server-only';
import { isGuest } from '@/lib/guest/shared';
import { bindings } from '@/lib/hub';

const FROM = { email: 'hello@waw.ai.id', name: 'Waw' };
export const APP_URL = (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(/\/$/, '');

/**
 * Whether mail to any address works. Cloudflare's free plan only delivers to
 * addresses verified in the account, so there it needs Resend or a paid plan.
 */
export const emailConfigured = () =>
  !!process.env.RESEND_API_KEY || (!!bindings().EMAIL && process.env.EMAIL_TO_ANYONE === '1');

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export interface EmailInput {
  to: string;
  subject: string;
  /** Plain text. Blank lines separate paragraphs. */
  body: string;
  action?: { label: string; url: string };
  replyTo?: string;
}

/** Sends one email. All text is escaped here, so callers pass it as is. */
export async function sendEmail({ to, subject, body, action, replyTo }: EmailInput): Promise<void> {
  if (isGuest(to)) return; // a guest's address is made up
  const paragraphs = body.trim().split(/\n{2,}/).map((p) =>
    `<p style="margin:0 0 14px">${escapeHtml(p).replace(/\n/g, '<br>')}</p>`).join('');
  const button = action
    ? `<a href="${escapeHtml(action.url)}" style="display:inline-block;margin-top:8px;padding:11px 18px;border-radius:10px;background:#106CD8;color:#fff;font-weight:600;text-decoration:none">${escapeHtml(action.label)}</a>`
    : '';
  const content = {
    subject: subject.replace(/[\r\n]+/g, ' ').slice(0, 180),
    text: [body.trim(), action && `${action.label}: ${action.url}`].filter(Boolean).join('\n\n'),
    html: `<!doctype html><html lang="en"><body style="margin:0;background:#EEF3F9;font:15px/1.6 'Plus Jakarta Sans',-apple-system,'Segoe UI',Arial,sans-serif;color:#14213A">
<div style="max-width:520px;margin:0 auto;padding:28px 16px">
<div style="padding:28px;border-radius:16px;background:#fff">
<img src="${APP_URL}/logo.png" alt="Waw" width="36" height="36" style="display:block;margin-bottom:20px;border-radius:9px">
<h1 style="margin:0 0 14px;font-size:20px;line-height:1.35">${escapeHtml(subject)}</h1>
${paragraphs}${button}</div>
<p style="margin:16px 8px;font-size:12px;color:#5A6880">You can change what Waw sends you in <a href="${APP_URL}/dashboard" style="color:#106CD8">Settings, Notifications</a>.</p>
</div></body></html>`,
  };

  if (process.env.RESEND_API_KEY) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...content, to, from: `${FROM.name} <${FROM.email}>`, reply_to: replyTo }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text()).slice(0, 200)}`);
    return;
  }
  const { EMAIL } = bindings();
  if (!EMAIL) throw new Error('Email is not available here');
  await EMAIL.send({ ...content, to, from: FROM, ...(replyTo && { replyTo }) });
}

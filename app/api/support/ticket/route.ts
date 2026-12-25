import { NextResponse } from 'next/server';
import { sendEmail } from '@/lib/email';

const text = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

/** Forwards a question from the public site to the Waw mailbox. */
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const name = text(body.name, 100);
  const email = text(body.email, 200);
  const company = text(body.company, 100);
  const question = text(body.question, 4000);
  if (!name || !question || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: 'Name, email, and question are required.' }, { status: 400 });
  }
  try {
    await sendEmail({
      to: process.env.CONTACT_EMAIL || 'hello@waw.ai.id',
      replyTo: email,
      subject: `Question from ${name}`,
      body: `${question}\n\n${name}${company ? `, ${company}` : ''}\n${email}`,
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[support/ticket]', error);
    return NextResponse.json({ error: 'Your question could not be sent. Please email hello@waw.ai.id.' }, { status: 502 });
  }
}

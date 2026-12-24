import { Resend } from 'resend';

// Support either env naming so we don't fight the .env file.
const FROM = process.env.RESEND_EMAIL_FROM || process.env.RESEND_FROM_EMAIL || 'Waw <no-reply@waw.ai.id>';
const apiKey = process.env.RESEND_API_KEY;

export const resend = apiKey ? new Resend(apiKey) : null;
export const EMAIL_FROM = FROM;

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

/** Escapes user-supplied text before it's interpolated into an email's HTML body. */
function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Shared branded HTML shell so every transactional email looks consistent. */
function shell(title: string, bodyHtml: string, cta?: { label: string; href: string }) {
  return `<!doctype html><html><body style="margin:0;background:#f4f5f7;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#0f1115;">
  <div style="max-width:520px;margin:0 auto;padding:32px 20px;">
    <div style="background:#ffffff;border:1px solid #e8e9ee;border-radius:16px;overflow:hidden;">
      <div style="background:linear-gradient(135deg,#5b34d6,#7c3aed);padding:24px 28px;">
        <span style="color:#fff;font-size:20px;font-weight:800;letter-spacing:-0.02em;">Waw</span>
      </div>
      <div style="padding:28px;">
        <h1 style="margin:0 0 12px;font-size:20px;font-weight:800;">${title}</h1>
        <div style="font-size:14px;line-height:1.65;color:#3a3f4b;">${bodyHtml}</div>
        ${cta ? `<a href="${cta.href}" style="display:inline-block;margin-top:22px;background:linear-gradient(135deg,#5b34d6,#7c3aed);color:#fff;text-decoration:none;font-weight:700;font-size:14px;padding:12px 22px;border-radius:10px;">${cta.label}</a>
        <p style="margin-top:16px;font-size:12px;color:#8a8f9c;">Or copy this link into your browser:<br><span style="color:#5b34d6;word-break:break-all;">${cta.href}</span></p>` : ''}
      </div>
    </div>
    <p style="text-align:center;margin-top:18px;font-size:11px;color:#9aa0ad;">Waw — All your work in one place.<br>Proudly made in Indonesia.</p>
  </div></body></html>`;
}

export async function sendPasswordReset(opts: { to: string; resetLink: string }) {
  if (!resend) throw new Error('RESEND_API_KEY not configured');
  return resend.emails.send({
    from: EMAIL_FROM,
    to: opts.to,
    subject: 'Reset your Waw password',
    html: shell(
      'Reset Password',
      `<p>We received a request to reset the password for your Waw account.</p>
       <p>Click the button below to create a new password. This link is valid for <strong>1 hour</strong>.</p>
       <p style="margin-top:12px;font-size:12px;color:#8a8f9c;">If you did not request a password reset, ignore this email — your account remains secure.</p>`,
      { label: 'Reset Password', href: opts.resetLink }
    ),
  });
}

export async function sendConfirmationEmail(opts: { to: string; fullName?: string; confirmLink: string }) {
  if (!resend) throw new Error('RESEND_API_KEY not configured');
  const fullName = opts.fullName ? escapeHtml(opts.fullName) : '';
  return resend.emails.send({
    from: EMAIL_FROM,
    to: opts.to,
    subject: 'Confirm your email for Waw',
    html: shell(
      'Confirm Your Email',
      `<p>Hi${fullName ? ` ${fullName}` : ''},</p>
       <p>Thanks for signing up for Waw. Click the button below to confirm your email address and start using your workspace.</p>
       <p style="margin-top:12px;font-size:12px;color:#8a8f9c;">If you did not sign up for Waw, ignore this email.</p>`,
      { label: 'Confirm Email', href: opts.confirmLink }
    ),
  });
}

export async function sendWorkspaceInvitation(opts: {
  to: string;
  workspaceName: string;
  inviterName: string;
  token: string;
}) {
  if (!resend) throw new Error('RESEND_API_KEY not configured');
  const href = `${APP_URL}/invite/${opts.token}`;
  const workspaceName = escapeHtml(opts.workspaceName);
  const inviterName = escapeHtml(opts.inviterName);
  return resend.emails.send({
    from: EMAIL_FROM,
    to: opts.to,
    subject: `${opts.inviterName} invited you to ${opts.workspaceName} on Waw`,
    html: shell(
      `You're invited to ${workspaceName}`,
      `<p><strong>${inviterName}</strong> invited you to collaborate in the <strong>${workspaceName}</strong> workspace on Waw.</p>
       <p>Click the button below to accept the invitation and start working with your team.</p>`,
      { label: 'Accept Invitation', href }
    ),
  });
}

/** Someone was @mentioned in a task description or comment. */
export async function sendMentionEmail(opts: {
  to: string;
  actorName: string;
  taskTitle: string;
  location: string;
  link: string;
}) {
  if (!resend) throw new Error('RESEND_API_KEY not configured');
  const actorName = escapeHtml(opts.actorName);
  const taskTitle = escapeHtml(opts.taskTitle);
  const location = escapeHtml(opts.location);
  return resend.emails.send({
    from: EMAIL_FROM,
    to: opts.to,
    subject: `${opts.actorName} mentioned you on Waw`,
    html: shell(
      'You Were Mentioned',
      `<p><strong>${actorName}</strong> mentioned you in the ${location} of task <strong>${taskTitle}</strong>.</p>
       <p>Open the task to see the full message and reply.</p>`,
      { label: 'Open Task', href: opts.link }
    ),
  });
}

/** The task creator is emailed when their task gets a reply or a status change. */
export async function sendTaskActivityEmail(opts: {
  to: string;
  actorName: string;
  taskTitle: string;
  kind: 'mention' | 'comment' | 'status';
  detail?: string;
  link: string;
}) {
  if (!resend) throw new Error('RESEND_API_KEY not configured');
  const actorName = escapeHtml(opts.actorName);
  const taskTitle = escapeHtml(opts.taskTitle);
  const detail = opts.detail ? escapeHtml(opts.detail) : '';
  const isComment = opts.kind === 'comment';
  return resend.emails.send({
    from: EMAIL_FROM,
    to: opts.to,
    subject: isComment
      ? `${opts.actorName} replied to your task: ${opts.taskTitle}`
      : `Your task status changed: ${opts.taskTitle}`,
    html: shell(
      isComment ? 'New Reply on Your Task' : 'Task Status Changed',
      isComment
        ? `<p><strong>${actorName}</strong> added a reply to the task you created, <strong>${taskTitle}</strong>.</p>
           ${detail ? `<div style="margin-top:14px;padding:12px 14px;border-left:3px solid #106CD8;background:#f7f9fc;border-radius:0 8px 8px 0;color:#3a3f4b;">${detail}</div>` : ''}
           <p>Open the task to read and reply.</p>`
        : `<p><strong>${actorName}</strong> changed the status of the task you created, <strong>${taskTitle}</strong>.</p>
           ${detail ? `<p>New status: <strong>${detail}</strong></p>` : ''}
           <p>Open the task to see the details.</p>`,
      { label: 'Open Task', href: opts.link }
    ),
  });
}

export async function sendTicketEmail(opts: {
  name: string;
  email: string;
  company?: string;
  question: string;
}) {
  if (!resend) throw new Error('RESEND_API_KEY not configured');
  const name = escapeHtml(opts.name);
  const email = escapeHtml(opts.email);
  const company = opts.company ? escapeHtml(opts.company) : '';
  const question = escapeHtml(opts.question);
  return resend.emails.send({
    from: EMAIL_FROM,
    to: 'hello@waw.ai.id',
    subject: `[NEW TICKET] Question from ${opts.name}`,
    html: shell(
      'New Support Ticket',
      `<p>You received a new ticket from the customer support chatbot assistant.</p>
       <table style="width:100%; border-collapse:collapse; margin-top:16px; font-size:14px; color:#3a3f4b;">
         <tr style="border-bottom:1px solid #e8e9ee;">
           <td style="padding:10px 0; font-weight:bold; width:120px;">Sender Name</td>
           <td style="padding:10px 0;">${name}</td>
         </tr>
         <tr style="border-bottom:1px solid #e8e9ee;">
           <td style="padding:10px 0; font-weight:bold;">Email Address</td>
           <td style="padding:10px 0;"><a href="mailto:${email}" style="color:#5b34d6; text-decoration:none; font-weight:600;">${email}</a></td>
         </tr>
         ${company ? `
         <tr style="border-bottom:1px solid #e8e9ee;">
           <td style="padding:10px 0; font-weight:bold;">Company</td>
           <td style="padding:10px 0;">${company}</td>
         </tr>` : ''}
         <tr>
           <td style="padding:10px 0; font-weight:bold; vertical-align:top;">Question</td>
           <td style="padding:10px 0; white-space:pre-wrap; line-height:1.6;">${question}</td>
         </tr>
       </table>`
    ),
  });
}


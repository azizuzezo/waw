// Server-only helpers for the shared DuaCincin WO WhatsApp engine.
//
// The engine (dc-wa-engine) is driven through the invitation product's relay
// endpoint (`api/wa.js?action=relay`), authenticated with the shared
// WHATSAPP_BOT_SECRET. It accepts either a phone number or a group JID
// (`...@g.us`). Never import this file from a client component.

const DEFAULT_RELAY_URL = 'https://invitation.duacincin.id/api/wa?action=relay';

export function whatsappRelayConfigured(): boolean {
  return Boolean(process.env.WHATSAPP_BOT_SECRET);
}

export interface WhatsAppSendResult {
  ok: boolean;
  status?: number;
  error?: string;
}

/** Send one text message to a phone JID or a WhatsApp group JID. */
export async function sendWhatsAppMessage(jid: string, text: string): Promise<WhatsAppSendResult> {
  const secret = process.env.WHATSAPP_BOT_SECRET || '';
  const url = process.env.WA_RELAY_URL || DEFAULT_RELAY_URL;
  if (!secret) return { ok: false, error: 'not_configured' };
  if (!jid || !text.trim()) return { ok: false, error: 'bad_request' };

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Bot-Secret': secret,
      },
      body: JSON.stringify({ jid, text: text.slice(0, 2000) }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      console.error('[whatsapp] relay failed:', res.status, body.slice(0, 200));
      return { ok: false, status: res.status };
    }
    return { ok: true, status: res.status };
  } catch (err) {
    console.error('[whatsapp] relay error:', err);
    return { ok: false, error: 'network' };
  }
}

/** List WhatsApp groups joined by the official number (for the settings picker). */
export async function listWhatsAppGroups(): Promise<Array<{ jid: string; name: string }>> {
  const secret = process.env.WHATSAPP_BOT_SECRET || '';
  const base = process.env.WA_RELAY_URL || DEFAULT_RELAY_URL;
  if (!secret) return [];
  try {
    const url = new URL(base);
    url.searchParams.set('action', 'groups');
    const res = await fetch(url.toString(), {
      headers: { 'X-Bot-Secret': secret },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) {
      console.error('[whatsapp] groups failed:', res.status);
      return [];
    }
    const data = await res.json();
    return Array.isArray(data?.groups) ? data.groups : [];
  } catch (err) {
    console.error('[whatsapp] groups error:', err);
    return [];
  }
}

import 'server-only';
import { getCloudflareContext } from '@opennextjs/cloudflare';

/**
 * The hub is a Durable Object (worker/hub.ts) that holds the WhatsApp
 * engine's connection and the alarm for the next message to send. It only
 * exists on Cloudflare, so `next dev` gets null.
 */
export interface HubStatus {
  connected: boolean;
  state: 'offline' | 'pairing' | 'online';
  number: string | null;
  pairingCode: string | null;
  qr: string | null;
  /** Sent through a shared number, which nobody can write back to. */
  relay?: boolean;
}

export interface Hub {
  wake(at: number): Promise<void>;
  sendWhatsApp(phone: string, text: string): Promise<{ ok: boolean; error?: string }>;
  status(): Promise<HubStatus>;
}

interface Bindings {
  HUB?: { idFromName(name: string): unknown; get(id: unknown): Hub };
  EMAIL?: { send(message: object): Promise<{ messageId: string }> };
}

export function bindings(): Bindings {
  try {
    return getCloudflareContext().env as Bindings;
  } catch {
    return {};
  }
}

export function getHub(): Hub | null {
  const { HUB } = bindings();
  return HUB ? HUB.get(HUB.idFromName('main')) : null;
}

export async function whatsAppStatus(): Promise<HubStatus> {
  const off: HubStatus = { connected: false, state: 'offline', number: null, pairingCode: null, qr: null };
  try {
    return (await getHub()?.status()) ?? off;
  } catch (error) {
    console.error('[hub] status', error);
    return off;
  }
}

export async function sendWhatsApp(phone: string, text: string): Promise<{ ok: boolean; error?: string }> {
  try {
    return (await getHub()?.sendWhatsApp(phone, text)) ?? { ok: false, error: 'WhatsApp is not available here' };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'send failed' };
  }
}

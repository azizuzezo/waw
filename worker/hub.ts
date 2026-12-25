import { DurableObject } from 'cloudflare:workers';

export interface HubEnv {
  HUB: DurableObjectNamespace<Hub>;
  WORKER_SELF_REFERENCE: Fetcher;
  ENGINE_SECRET: string;
  /** Set both to send through a shared WhatsApp gateway instead of wa-engine. */
  WA_RELAY_URL?: string;
  WA_RELAY_SECRET?: string;
  [key: string]: unknown;
}

type FromEngine =
  | { type: 'state'; state: 'offline' | 'pairing' | 'online'; number?: string; pairingCode?: string; qr?: string }
  | { type: 'sent'; id: string; ok: boolean; error?: string }
  | { type: 'message'; chat: string; from: string; text: string };

const OFFLINE = { state: 'offline' as const, number: null, pairingCode: null, qr: null };
const SEND_TIMEOUT_MS = 40_000;
const RETRY_MS = 60_000;
const RELAY_STATUS_MS = 60_000;

/**
 * One object with two jobs: hold the WebSocket the WhatsApp engine opens to
 * us (so the engine needs no public address), and keep one alarm for the
 * next reminder or briefing (so nothing polls the database).
 */
export class Hub extends DurableObject<HubEnv> {
  private waiting = new Map<string, (result: { ok: boolean; error?: string }) => void>();

  private engine = () => this.ctx.getWebSockets().find((s) => s.readyState === WebSocket.OPEN);

  // ── Engine connection ─────────────────────────────────────────────────────

  async fetch(request: Request): Promise<Response> {
    if (!(await this.isEngine(request.headers.get('Authorization') ?? ''))) return new Response('Not found', { status: 404 });
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 });
    // A reconnecting engine replaces its old, possibly dead, connection.
    for (const old of this.ctx.getWebSockets()) old.close(1012, 'replaced');
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    return new Response(null, { status: 101, webSocket: client });
  }

  private async isEngine(header: string) {
    if (!this.env.ENGINE_SECRET) return false;
    const hash = (value: string) => crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
    const [given, expected] = await Promise.all([hash(header), hash(`Bearer ${this.env.ENGINE_SECRET}`)]);
    return crypto.subtle.timingSafeEqual(given, expected);
  }

  async webSocketMessage(socket: WebSocket, raw: string | ArrayBuffer) {
    const message = JSON.parse(String(raw)) as FromEngine;
    if (message.type === 'state') {
      const { state, number = null, pairingCode = null, qr = null } = message;
      await this.ctx.storage.put('state', { state, number, pairingCode, qr });
    } else if (message.type === 'sent') {
      this.waiting.get(message.id)?.({ ok: message.ok, error: message.error });
    } else if (message.type === 'message') {
      const response = await this.app('/api/internal/inbound', { from: message.from, text: message.text });
      const { reply } = response.ok ? await response.json<{ reply: string | null }>() : { reply: null };
      if (reply) socket.send(JSON.stringify({ type: 'send', id: crypto.randomUUID(), to: message.chat, text: reply }));
    }
  }

  async webSocketClose(socket: WebSocket) {
    // A replaced connection closes after the new one has reported its state.
    if (!this.ctx.getWebSockets().some((s) => s !== socket && s.readyState === WebSocket.OPEN)) {
      await this.ctx.storage.put('state', OFFLINE);
    }
  }

  async webSocketError(socket: WebSocket) {
    await this.webSocketClose(socket);
  }

  // ── Called by the app ─────────────────────────────────────────────────────

  async status() {
    if (this.relayed()) return this.relayStatus();
    const saved = (await this.ctx.storage.get<{ state: string }>('state')) ?? OFFLINE;
    const connected = !!this.engine();
    return { ...(connected ? saved : OFFLINE), connected };
  }

  async sendWhatsApp(phone: string, text: string): Promise<{ ok: boolean; error?: string }> {
    if (this.relayed()) return this.relay(phone, text);
    const socket = this.engine();
    const { state } = await this.status();
    if (!socket || state !== 'online') return { ok: false, error: 'WhatsApp is offline' };
    const id = crypto.randomUUID();
    const result = new Promise<{ ok: boolean; error?: string }>((resolve) => {
      const timer = setTimeout(() => resolve({ ok: false, error: 'WhatsApp did not answer in time' }), SEND_TIMEOUT_MS);
      this.waiting.set(id, (r) => { clearTimeout(timer); resolve(r); });
    }).finally(() => this.waiting.delete(id));
    socket.send(JSON.stringify({ type: 'send', id, to: phone, text }));
    return result;
  }

  // ── Shared gateway: send only, and it has its own daily limit for us ─────

  private relayed = () => !!(this.env.WA_RELAY_URL && this.env.WA_RELAY_SECRET);

  private relayFetch(action: string, init: RequestInit = {}) {
    const url = new URL(this.env.WA_RELAY_URL!);
    url.searchParams.set('action', action);
    return fetch(url, {
      ...init, signal: AbortSignal.timeout(15_000),
      headers: { 'Content-Type': 'application/json', 'X-Bot-Secret': this.env.WA_RELAY_SECRET! },
    });
  }

  private async relayStatus() {
    const saved = await this.ctx.storage.get<{ linked: boolean; at: number }>('relay');
    let linked = saved?.linked ?? false;
    if (!saved || Date.now() - saved.at > RELAY_STATUS_MS) {
      try {
        const response = await this.relayFetch('relay_status');
        linked = response.ok && (await response.json<{ linked: boolean }>()).linked;
      } catch (error) {
        console.error('[hub] relay status', error);
        linked = false;
      }
      await this.ctx.storage.put('relay', { linked, at: Date.now() });
    }
    return { ...OFFLINE, state: linked ? 'online' as const : 'offline' as const, connected: linked, relay: true };
  }

  private async relay(phone: string, text: string): Promise<{ ok: boolean; error?: string }> {
    try {
      const response = await this.relayFetch('relay', { method: 'POST', body: JSON.stringify({ phone, text: text.slice(0, 1900) }) });
      return response.ok ? { ok: true } : { ok: false, error: `The WhatsApp gateway answered ${response.status}` };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : 'send failed' };
    }
  }

  /** Runs the sender at `at`, unless it already runs earlier. */
  async wake(at: number) {
    const current = await this.ctx.storage.getAlarm();
    if (current === null || at < current) await this.ctx.storage.setAlarm(at);
  }

  async alarm() {
    let next: number | null = Date.now() + RETRY_MS;
    try {
      const response = await this.app('/api/internal/dispatch', {});
      if (!response.ok) throw new Error(`dispatch answered ${response.status}`);
      next = (await response.json<{ next: number | null }>()).next;
    } catch (error) {
      console.error('[hub] alarm', error);
    }
    if (next) await this.wake(next);
  }

  private app(path: string, body: object) {
    return this.env.WORKER_SELF_REFERENCE.fetch(`https://waw.ai.id${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${this.env.ENGINE_SECRET}` },
      body: JSON.stringify(body),
    });
  }
}

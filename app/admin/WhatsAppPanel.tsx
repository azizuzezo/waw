'use client';

import { useEffect, useState } from 'react';

interface Status { connected: boolean; state: 'offline' | 'pairing' | 'online'; number: string | null; pairingCode: string | null; qrSvg: string | null; relay?: boolean }

/** Shows whether Waw's WhatsApp number is online, and the QR code to link it. */
export function WhatsAppPanel() {
  const [status, setStatus] = useState<Status | null>(null);
  useEffect(() => {
    const load = () => fetch('/api/admin/whatsapp').then((r) => (r.ok ? r.json() : null)).then(setStatus, () => setStatus(null));
    void load();
    const timer = setInterval(() => document.visibilityState === 'visible' && load(), 5000);
    return () => clearInterval(timer);
  }, []);
  return (
    <section className="rounded-2xl border bg-card p-6" aria-live="polite">
      <h2 className="text-base font-semibold">WhatsApp number</h2>
      {status?.relay ? <p className="mt-1 text-sm">{status.connected ? 'Online. Messages go out through the shared DuaCincin number.' : 'The shared DuaCincin number is offline. Link it again in the DuaCincin admin panel.'}</p>
        : !status ? <p className="mt-1 text-sm text-muted-foreground">Checking</p>
        : status.state === 'online' ? <p className="mt-1 text-sm">Online as <span className="font-semibold">+{status.number}</span></p>
        : status.state === 'pairing' && status.qrSvg ? (
          <div className="mt-4 flex flex-wrap items-start gap-6">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`data:image/svg+xml;utf8,${encodeURIComponent(status.qrSvg)}`} alt="QR code to link WhatsApp" width={240} height={240} className="rounded-lg bg-white" />
            <div className="max-w-sm text-sm">
              <p className="font-semibold">Link Waw&apos;s phone</p>
              <ol className="mt-2 list-decimal space-y-1 pl-5"><li>Open WhatsApp on the phone with Waw&apos;s own number</li><li>Go to Linked devices, then Link a device</li><li>Scan this code. It changes every few seconds.</li></ol>
              {status.pairingCode && <p className="mt-4">Or choose &quot;Link with phone number&quot; and enter <span className="select-all font-mono text-base font-semibold">{status.pairingCode}</span></p>}
            </div>
          </div>
        ) : <p className="mt-1 text-sm text-muted-foreground">{status.connected ? 'The engine is running, but WhatsApp is not connected yet.' : 'The engine is not running. Start wa-engine on the server and this turns into a QR code.'}</p>}
    </section>
  );
}

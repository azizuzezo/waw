'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Section } from '@/components/settings/Section';
import { Button } from '@/components/ui/button';
import { Field, selectClass } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { api, errorText, timezone } from '@/lib/client/api';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';

interface Settings {
  timezone: string; phone: string | null; phoneVerified: boolean; whatsappEnabled: boolean; emailEnabled: boolean; briefingEnabled: boolean; briefingTime: string;
}
interface Loaded { settings: Settings; email: string; emailAvailable: boolean; whatsapp: { online: boolean; number: string | null } }

const pretty = (digits: string) => `+${digits.replace(/^(62|91|1|44|65|60)(\d{3})(\d{3,4})(\d+)$/, '$1 $2 $3 $4')}`;

export function NotificationSettings() {
  const workspaceId = useWorkspaceStore((s) => s.currentWorkspace?.id);
  const [data, setData] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState('');

  const load = useCallback(() => {
    setFailed('');
    api<Loaded>('/api/settings/notifications').then(setData, (e) => setFailed(errorText(e)));
  }, []);
  useEffect(load, [load]);

  if (failed) return <p role="alert" className="text-sm">{failed} <button type="button" onClick={load} className="font-semibold text-primary hover:underline">Try again</button></p>;
  if (!data) return <div className="max-w-2xl space-y-4"><Skeleton className="h-24 rounded-xl" /><Skeleton className="h-24 rounded-xl" /></div>;

  const { settings } = data;
  const save = async (patch: Partial<Settings>) => {
    const before = data;
    // A first change also stores the browser's zone, so times are right.
    const next = { ...settings, ...patch };
    setData({ ...data, settings: next });
    try {
      await api('/api/settings/notifications', { workspaceId, ...next }, 'PUT');
    } catch (error) {
      setData(before);
      toast.error(errorText(error));
    }
  };
  const zones = [...new Set([settings.timezone, timezone(), ...(typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : [])])];
  const reach = [settings.phoneVerified && settings.whatsappEnabled && 'WhatsApp', settings.emailEnabled && data.emailAvailable && 'email'].filter(Boolean).join(' and ');

  return (
    <div>
      <Section title="WhatsApp" description="Reminders and your morning plan, titled WAW Reminder. They come from the number of DuaCincin, by the same maker. Nobody reads replies there.">
        <Phone data={data} workspaceId={workspaceId} onChange={load} />
        {settings.phoneVerified && <Row id="wa" label="Send to WhatsApp" checked={settings.whatsappEnabled} onChange={(whatsappEnabled) => save({ whatsappEnabled })} />}
      </Section>
      <Section title="Email" description={<>Sent to <span className="break-all font-medium text-foreground">{data.email}</span></>}>
        <Row id="email" label="Send reminders and mentions by email" hint={data.emailAvailable ? 'Also used if a WhatsApp message cannot be delivered.' : 'Waw cannot send email yet. Your choice is saved for when it can.'} checked={settings.emailEnabled} onChange={(emailEnabled) => save({ emailEnabled })} />
      </Section>
      <Section title="Morning plan" description="A few sentences on what to do first, what is late and what is coming.">
        <Row id="briefing" label="Send it every day" hint={settings.briefingEnabled ? (reach ? `Goes to ${reach}.` : 'Turn on WhatsApp or email to receive it.') : undefined} checked={settings.briefingEnabled} onChange={(briefingEnabled) => save({ briefingEnabled, timezone: timezone() })} />
        <div className="grid gap-4 sm:grid-cols-[9rem_1fr]">
          <Field label="Time" htmlFor="briefing-time"><Input id="briefing-time" type="time" defaultValue={settings.briefingTime} onBlur={(e) => e.target.value && e.target.value !== settings.briefingTime && save({ briefingTime: e.target.value })} /></Field>
          <Field label="Time zone" htmlFor="zone">
            <select id="zone" value={settings.timezone} onChange={(e) => save({ timezone: e.target.value })} className={selectClass}>{zones.map((z) => <option key={z} value={z}>{z.replace(/_/g, ' ')}</option>)}</select>
          </Field>
        </div>
      </Section>
    </div>
  );
}

function Row({ id, label, hint, checked, onChange }: { id: string; label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-6">
      <label htmlFor={id} className="text-[15px] font-medium">{label}{hint && <span className="block text-sm font-normal text-muted-foreground">{hint}</span>}</label>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  );
}

/** Number, then the code Waw sends to it. */
function Phone({ data, workspaceId, onChange }: { data: Loaded; workspaceId?: string; onChange: () => void }) {
  const { settings, whatsapp } = data;
  const [editing, setEditing] = useState(!settings.phoneVerified);
  const [phone, setPhone] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const attempt = async (action: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try { await action(); } catch (e) { setError(errorText(e)); } finally { setBusy(false); }
  };
  const send = () => attempt(async () => {
    const res = await api<{ phone: string }>('/api/settings/notifications/phone', { workspaceId, phone });
    setSentTo(res.phone);
    setCode('');
  });
  const verify = () => attempt(async () => {
    await api('/api/settings/notifications/phone', { workspaceId, phone: `+${sentTo}`, code });
    toast.success('Your number is connected');
    setEditing(false);
    setSentTo(null);
    onChange();
  });
  const remove = () => attempt(async () => {
    await api('/api/settings/notifications/phone', undefined, 'DELETE');
    setEditing(true);
    onChange();
  });
  const errorLine = error && <p id="phone-error" role="alert" className="text-sm font-medium text-destructive">{error}</p>;

  if (settings.phoneVerified && !editing) {
    return (
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="mr-auto">
          <p className="text-[15px] font-semibold tabular-nums">{pretty(settings.phone!)}</p>
          <p className="text-sm text-muted-foreground">
            {whatsapp.number ? <>Connected. <a className="font-semibold text-primary hover:underline" href={`https://wa.me/${whatsapp.number}`} target="_blank" rel="noreferrer">Write to Waw</a></> : whatsapp.online ? 'Connected. Reminders are sent here.' : 'Connected, but WhatsApp is offline right now.'}
          </p>
        </div>
        <Button variant="outline" size="sm" className="h-9" onClick={() => setEditing(true)}>Change</Button>
        <Button variant="ghost" size="sm" className="h-9" onClick={remove} disabled={busy}>Remove</Button>
        {errorLine}
      </div>
    );
  }
  return sentTo ? (
    <form onSubmit={(e) => { e.preventDefault(); void verify(); }} className="space-y-3">
      <Field label="6-digit code" htmlFor="code" hint={`Sent on WhatsApp to ${pretty(sentTo)}. It can take a few seconds.`}>
        <Input id="code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" autoFocus aria-describedby={error ? 'phone-error' : undefined} aria-invalid={!!error} className="max-w-44 text-lg font-semibold tracking-[0.25em]" />
      </Field>
      {errorLine}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={busy} disabled={code.length !== 6}>Connect number</Button>
        <Button type="button" variant="ghost" onClick={() => { setSentTo(null); setError(''); }} disabled={busy}>Use another number</Button>
      </div>
    </form>
  ) : (
    <form onSubmit={(e) => { e.preventDefault(); void send(); }} className="space-y-3">
      <Field label="WhatsApp number" htmlFor="phone" hint="With country code. Indonesian numbers can start with 08.">
        <Input id="phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" placeholder="+62 812 3456 7890" aria-describedby={error ? 'phone-error' : undefined} aria-invalid={!!error} />
      </Field>
      {errorLine}
      {!whatsapp.online && <p className="text-sm text-muted-foreground">Waw on WhatsApp is offline right now, so a code cannot be sent. Try again later.</p>}
      <div className="flex gap-2">
        <Button type="submit" loading={busy} disabled={phone.replace(/\D/g, '').length < 8 || !whatsapp.online}>Send me a code</Button>
        {settings.phoneVerified && <Button type="button" variant="ghost" onClick={() => setEditing(false)}>Cancel</Button>}
      </div>
    </form>
  );
}

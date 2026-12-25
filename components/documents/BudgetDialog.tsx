'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field, selectClass } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { api, errorText } from '@/lib/client/api';
import type { Budget } from '@/lib/budgets';
import { SPEND_CATEGORIES } from '@/lib/documents/types';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';

export function BudgetDialog({ open, onClose, onSaved, ...form }: { open: boolean; onClose: () => void; onSaved: () => void; budgets: Budget[]; startDay: number; currencies: string[] }) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader className="text-left"><DialogTitle>Monthly limits</DialogTitle><DialogDescription>Leave a group empty if it needs no limit. Only you can see these.</DialogDescription></DialogHeader>
        {open && <Form {...form} onClose={onClose} onSaved={onSaved} />}
      </DialogContent>
    </Dialog>
  );
}

function Form({ budgets, startDay, currencies, onClose, onSaved }: { budgets: Budget[]; startDay: number; currencies: string[]; onClose: () => void; onSaved: () => void }) {
  const workspaceId = useWorkspaceStore((s) => s.currentWorkspace?.id);
  const valuesOf = (c: string) => Object.fromEntries(budgets.filter((b) => b.currency === c).map((b) => [b.category, String(b.amount)]));
  const [currency, setCurrency] = useState(currencies[0]);
  const [values, setValues] = useState<Record<string, string>>(() => valuesOf(currencies[0]));
  const [start, setStart] = useState(startDay);
  const [busy, setBusy] = useState(false);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const limits = Object.fromEntries(Object.entries(values).filter(([, v]) => Number(v) > 0).map(([k, v]) => [k, Number(v)]));
      await api('/api/budgets', { workspaceId, currency, limits, startDay: start }, 'PUT');
      onSaved();
      onClose();
    } catch (error) {
      toast.error(errorText(error));
      setBusy(false);
    }
  };
  return (
    <form onSubmit={save} className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Currency" htmlFor="budget-currency">
          <select id="budget-currency" value={currency} onChange={(e) => { setCurrency(e.target.value); setValues(valuesOf(e.target.value)); }} className={selectClass}>{currencies.map((c) => <option key={c}>{c}</option>)}</select>
        </Field>
        <Field label="Month starts on" htmlFor="budget-start">
          <select id="budget-start" value={start} onChange={(e) => setStart(Number(e.target.value))} className={selectClass}>{Array.from({ length: 28 }, (_, i) => <option key={i} value={i + 1}>Day {i + 1}</option>)}</select>
        </Field>
      </div>
      <ul className="max-h-[45vh] space-y-2 overflow-y-auto p-0.5">
        {Object.entries(SPEND_CATEGORIES).map(([key, name]) => (
          <li key={key} className="flex items-center gap-3">
            <label htmlFor={`budget-${key}`} className="min-w-0 flex-1 text-[15px] font-medium">{name}</label>
            <Input id={`budget-${key}`} type="number" inputMode="decimal" min={0} step="any" value={values[key] ?? ''} onChange={(e) => setValues((v) => ({ ...v, [key]: e.target.value }))} placeholder="No limit" className="w-40 text-right tabular-nums" />
          </li>
        ))}
      </ul>
      <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onClose} disabled={busy}>Cancel</Button><Button type="submit" loading={busy}>Save limits</Button></div>
    </form>
  );
}

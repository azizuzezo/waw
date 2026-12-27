'use client';

import { useEffect, useState } from 'react';
import { api, timezone } from '@/lib/client/api';
import { useLocale } from '@/lib/i18n/locale-context';
import { translateNow } from '@/lib/i18n/runtime';
import type { ToolResult } from '@/lib/tools/registry';

export interface FirstStep { title: string; detail: string | null }

const FALLBACK: FirstStep = { title: 'Open what you need and look at it for one minute', detail: 'You do not have to finish. You only have to begin.' };
const running = new Map<string, Promise<FirstStep>>();

/**
 * A five-minute first step for a task, written by the "Get unstuck" tool.
 * It is kept in this browser, so each task costs one request.
 */
export function useFirstStep(task: { id: string; title: string } | null | undefined, workspaceId?: string) {
  const { locale } = useLocale();
  const [step, setStep] = useState<{ key: string; value: FirstStep } | null>(null);
  const key = task ? `waw-step:${task.id}:${task.title}:${locale}` : '';
  const title = task?.title;

  useEffect(() => {
    if (!key || !workspaceId) return;
    const saved = localStorage.getItem(key);
    if (saved) { setStep({ key, value: JSON.parse(saved) }); return; }
    let stale = false;
    // The short wait skips tasks that are only passed over with "Later".
    const timer = setTimeout(() => {
      const request = running.get(key) ?? api<ToolResult>('/api/tools/run', {
        workspaceId, tool: 'unstuck', input: { task: title, why: "Don't know where to start" }, timezone: timezone(), locale,
      }).then((result) => {
        const first = result.type === 'list' ? result.items[0] : undefined;
        if (!first) return { title: translateNow(FALLBACK.title), detail: (FALLBACK.detail ? translateNow(FALLBACK.detail) : null) };
        const value = { title: first.title, detail: first.detail };
        localStorage.setItem(key, JSON.stringify(value));
        return value;
      }).catch(() => ({ title: translateNow(FALLBACK.title), detail: (FALLBACK.detail ? translateNow(FALLBACK.detail) : null) })).finally(() => running.delete(key));
      running.set(key, request);
      void request.then((value) => { if (!stale) setStep({ key, value }); });
    }, 700);
    return () => { stale = true; clearTimeout(timer); };
  }, [key, title, workspaceId, locale]);

  return step?.key === key ? step.value : null;
}

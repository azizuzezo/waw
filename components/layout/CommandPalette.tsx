'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Command } from 'cmdk';
import { CheckSquare, NotebookPen, Plus, ScanText, Search, type LucideIcon } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { createClient } from '@/lib/db/client';
import { useUIStore } from '@/lib/stores/ui-store';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';
import { TOOLS } from '@/lib/tools/registry';
import { EXTRA, MORE, NAV, SETTINGS } from './nav';

interface Hit { id: string; label: string; href: string; icon: LucideIcon }

const ITEM = 'flex h-12 cursor-pointer items-center gap-3 rounded-xl px-3.5 text-[15px] font-medium text-foreground data-[selected=true]:bg-accent';
const GROUP = '[&_[cmdk-group-heading]]:px-3.5 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:text-[13px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:text-muted-foreground';

/** Ctrl K: jump to a page or tool, or find a task, note or document. */
export function CommandPalette() {
  const router = useRouter();
  const { commandPaletteOpen: open, setCommandPaletteOpen: setOpen } = useUIStore();
  const workspace = useWorkspaceStore((s) => s.currentWorkspace);
  const [search, setSearch] = useState('');
  const [hits, setHits] = useState<Hit[]>([]);
  const base = `/${workspace?.slug}`;

  useEffect(() => {
    // Characters with a meaning in a LIKE pattern or PostgREST filter are dropped.
    const term = search.replace(/[%_*,()"\\]/g, ' ').trim();
    if (!workspace || term.length < 2) { setHits([]); return; }
    let stale = false;
    const timer = setTimeout(async () => {
      const db = createClient();
      const like = `%${term}%`;
      const [tasks, notes, documents] = await Promise.all([
        db.from('tasks').select('id,title,task_number').eq('workspace_id', workspace.id).ilike('title', like).limit(6),
        db.from('notes').select('id,title').eq('workspace_id', workspace.id).ilike('title', like).limit(4),
        db.from('documents').select('id,title').eq('workspace_id', workspace.id).or(`title.ilike.${like},body.ilike.${like}`).limit(5),
      ]);
      if (stale) return;
      setHits([
        ...(tasks.data ?? []).map((t) => ({ id: t.id, label: `#${t.task_number} ${t.title}`, href: `/tasks/${t.task_number}`, icon: CheckSquare })),
        ...(notes.data ?? []).map((n) => ({ id: n.id, label: n.title || 'Untitled', href: `/notes?open=${n.id}`, icon: NotebookPen })),
        ...(documents.data ?? []).map((d) => ({ id: d.id, label: d.title, href: `/documents?open=${d.id}`, icon: ScanText })),
      ]);
    }, 200);
    return () => { stale = true; clearTimeout(timer); };
  }, [search, workspace]);

  const go = (path: string) => { setOpen(false); setSearch(''); router.push(base + path); };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="top-[12vh] max-w-xl translate-y-0 gap-0 overflow-hidden p-0 sm:p-0">
        <DialogTitle className="sr-only">Search</DialogTitle>
        <DialogDescription className="sr-only">Find a page, tool, task, note or document</DialogDescription>
        <Command loop filter={(value, query, keywords) => (value.startsWith('hit:') || `${value} ${keywords?.join(' ')}`.toLowerCase().includes(query.toLowerCase()) ? 1 : 0)}>
          <div className="flex items-center gap-3 border-b pl-5 pr-14">
            <Search className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
            <Command.Input
              value={search} onValueChange={setSearch} placeholder="Find a task, note, document or tool"
              className="h-16 flex-1 bg-transparent text-lg outline-none placeholder:text-muted-foreground focus-visible:outline-none"
            />
          </div>
          <Command.List className="max-h-[50vh] overflow-y-auto p-2">
            <Command.Empty className="p-8 text-center text-sm text-muted-foreground">Nothing matches &quot;{search}&quot;.</Command.Empty>
            {hits.length > 0 && (
              <Command.Group heading="Found" className={GROUP}>
                {hits.map((h) => (
                  <Command.Item key={h.id} value={`hit:${h.id}`} onSelect={() => go(h.href)} className={ITEM}>
                    <h.icon className="h-4 w-4 shrink-0 text-primary" aria-hidden /> <span className="truncate">{h.label}</span>
                  </Command.Item>
                ))}
              </Command.Group>
            )}
            <Command.Group heading="Create" className={GROUP}>
              <Command.Item value="New task" onSelect={() => go('/tasks?new=1')} className={ITEM}><Plus className="h-4 w-4 text-primary" aria-hidden /> New task</Command.Item>
              <Command.Item value="New reminder" onSelect={() => go('/reminders?new=1')} className={ITEM}><Plus className="h-4 w-4 text-primary" aria-hidden /> New reminder</Command.Item>
              <Command.Item value="New habit" onSelect={() => go('/habits?new=1')} className={ITEM}><Plus className="h-4 w-4 text-primary" aria-hidden /> New habit</Command.Item>
            </Command.Group>
            <Command.Group heading="Go to" className={GROUP}>
              {[...NAV, ...MORE, ...EXTRA, SETTINGS].map((i) => (
                <Command.Item key={i.path} value={i.label} keywords={[i.keywords ?? '']} onSelect={() => go(`/${i.path}`)} className={ITEM}>
                  <i.icon className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden /> {i.label}
                </Command.Item>
              ))}
            </Command.Group>
            <Command.Group heading="Tools" className={GROUP}>
              {TOOLS.map((tool) => (
                <Command.Item key={tool.id} value={tool.name} keywords={[tool.description]} onSelect={() => go(`/tools/${tool.id}`)} className={ITEM}>
                  {tool.name}
                </Command.Item>
              ))}
            </Command.Group>
          </Command.List>
        </Command>
      </DialogContent>
    </Dialog>
  );
}

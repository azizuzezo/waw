'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ChevronRight, Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { PageHeader } from '@/components/ui/page-header';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';
import { TOOL_CATEGORIES, TOOLS } from '@/lib/tools/registry';

const MESSAGE_TOOL = {
  id: 'message', category: 'understand', name: 'Message to tasks',
  description: 'Finds every task, deadline and owner in an email, chat or letter, and drafts your reply.',
};
const ALL = [...TOOLS.map(({ id, category, name, description }) => ({ id, category: category as string, name, description })), MESSAGE_TOOL];

export default function ToolsPage() {
  const slug = useWorkspaceStore((s) => s.currentWorkspace?.slug);
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const found = ALL.filter((t) => !q || `${t.name} ${t.description}`.toLowerCase().includes(q));

  return (
    <div>
      <PageHeader
        title="Tools"
        description="Fill in a line or two and get something you can use. What you make can become tasks, a note or a message."
        actions={
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" aria-hidden />
            <Input type="search" aria-label="Find a tool" placeholder="Find a tool" value={query} onChange={(e) => setQuery(e.target.value)} className="pl-9" />
          </div>
        }
      />
      {found.length === 0 && (
        <p className="rounded-xl bg-muted p-6 text-sm text-muted-foreground">
          No tool matches &quot;{query}&quot;. <Link href={`/${slug}/ask`} className="font-semibold text-primary hover:underline">Ask Waw</Link> in your own words instead.
        </p>
      )}
      <div className="divide-y border-t">
        {TOOL_CATEGORIES.map((category) => {
          const tools = found.filter((t) => t.category === category.id);
          return tools.length > 0 && (
            <section key={category.id} aria-labelledby={`cat-${category.id}`} className="grid gap-x-10 gap-y-3 py-7 lg:grid-cols-[13rem_1fr]">
              <div>
                <h2 id={`cat-${category.id}`} className="text-base font-bold">{category.name}</h2>
                <p className="mt-0.5 text-sm text-muted-foreground">{category.hint}</p>
              </div>
              <ul className="grid gap-x-6 sm:grid-cols-2">
                {tools.map((tool) => (
                  <li key={tool.id}>
                    <Link
                      href={`/${slug}/tools/${tool.id}`}
                      className="group -mx-3 flex h-full items-start gap-2 rounded-xl px-3 py-3 transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block text-[15px] font-semibold text-foreground group-hover:text-primary">{tool.name}</span>
                        <span className="mt-0.5 block text-sm leading-snug text-muted-foreground">{tool.description}</span>
                      </span>
                      <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-muted-foreground group-hover:text-primary" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}

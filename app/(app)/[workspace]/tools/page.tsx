'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowUpRight, Search } from 'lucide-react';
import { Block } from '@/components/ui/block';
import { Input } from '@/components/ui/input';
import { PageHeader } from '@/components/ui/page-header';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';
import { TOOL_CATEGORIES, TOOLS } from '@/lib/tools/registry';

const MESSAGE_TOOL = {
  id: 'message', category: 'understand', name: 'Message to tasks',
  description: 'Finds every task, deadline and owner in an email, chat or letter, and drafts your reply.',
};
const VOICE_TOOL = {
  id: 'voice', category: 'write', name: 'Say it in their language',
  description: 'Record a message and get it in Hindi, Tamil or nine more Indian languages, still in your voice.',
};
const ALL = [...TOOLS.map(({ id, category, name, description }) => ({ id, category: category as string, name, description })), VOICE_TOOL, MESSAGE_TOOL];

export default function ToolsPage() {
  const slug = useWorkspaceStore((s) => s.currentWorkspace?.slug);
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const found = ALL.filter((t) => !q || `${t.name} ${t.description}`.toLowerCase().includes(q));

  return (
    <div>
      <PageHeader
        title="Tools"
        description="Fill in a line or two and get something you can use."
        actions={
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-muted-foreground" aria-hidden />
            <Input type="search" aria-label="Find a tool" placeholder="Find a tool" value={query} onChange={(e) => setQuery(e.target.value)} className="pl-10" />
          </div>
        }
      />
      {found.length === 0 && (
        <p className="rounded-3xl bg-muted p-6 text-[17px]">
          No tool matches &quot;{query}&quot;. <Link href={`/${slug}/ask`} className="font-semibold text-primary hover:underline">Ask Waw</Link> in your own words instead.
        </p>
      )}
      <div className="grid grid-cols-1 gap-3 pb-3 sm:gap-4 md:grid-cols-2 xl:grid-cols-3">
        {TOOL_CATEGORIES.map((category, i) => {
          const tools = found.filter((t) => t.category === category.id);
          return tools.length > 0 && (
            <Block key={category.id} tone={category.tone} order={i} aria-labelledby={`cat-${category.id}`} className="flex flex-col">
              <h2 id={`cat-${category.id}`} className="display text-[2.25rem] sm:text-[2.75rem]">{category.name}</h2>
              <p className="mt-2.5 text-[17px] text-muted-foreground">{category.hint}</p>
              <ul className="mt-auto divide-y divide-border pt-8">
                {tools.map((tool) => (
                  <li key={tool.id}>
                    <Link href={`/${slug}/tools/${tool.id}`} className="group flex items-start gap-3 rounded-lg py-3.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                      <span className="min-w-0 flex-1">
                        <span className="block text-xl font-semibold leading-tight tracking-[-0.03em]">{tool.name}</span>
                        <span className="mt-1 block text-[15px] leading-snug text-muted-foreground">{tool.description}</span>
                      </span>
                      <ArrowUpRight className="mt-0.5 h-6 w-6 shrink-0 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            </Block>
          );
        })}
      </div>
    </div>
  );
}

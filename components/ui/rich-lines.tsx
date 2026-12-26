import { Fragment } from 'react';
import { cn } from '@/lib/utils';

const bold = (line: string) =>
  line.split(/(\*\*[^*]+\*\*)/).map((part, i) =>
    part.startsWith('**') && part.endsWith('**') && part.length > 4 ? <strong key={i} className="font-semibold">{part.slice(2, -2)}</strong> : <Fragment key={i}>{part}</Fragment>);

/** Shows the small part of Markdown our prompts allow: paragraphs, "- " and **bold**. */
export function RichLines({ text, className }: { text: string; className?: string }) {
  const blocks: { list: boolean; lines: string[] }[] = [];
  for (const raw of text.replace(/^#+\s*/gm, '').split('\n')) {
    const item = /^\s*(?:[-*•]|\d+[.)])\s+(.*)$/.exec(raw);
    const last = blocks.at(-1);
    if (!raw.trim()) blocks.push({ list: false, lines: [] });
    else if (item) last?.list ? last.lines.push(item[1]) : blocks.push({ list: true, lines: [item[1]] });
    else if (last && !last.list) last.lines.push(raw);
    else blocks.push({ list: false, lines: [raw] });
  }
  return (
    <div dir="auto" className={cn('space-y-2.5 break-words text-[15px] leading-relaxed', className)}>
      {blocks.filter((b) => b.lines.length).map((block, i) => block.list ? (
        <ul key={i} className="list-disc space-y-1 pl-5 marker:text-muted-foreground">{block.lines.map((l, j) => <li key={j}>{bold(l)}</li>)}</ul>
      ) : (
        <p key={i}>{block.lines.map((l, j) => <Fragment key={j}>{j > 0 && <br />}{bold(l)}</Fragment>)}</p>
      ))}
    </div>
  );
}

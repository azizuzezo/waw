'use client';

import { useRef, useState } from 'react';
import { Camera, FileUp } from 'lucide-react';
import { toast } from 'sonner';
import { Lines } from '@/components/documents/PaperStack';
import { Block } from '@/components/ui/block';
import { Button } from '@/components/ui/button';
import { FILE_TYPES, MAX_FILE_BYTES } from '@/lib/ai/message-types';
import { api, ApiError, errorText } from '@/lib/client/api';
import { shrinkPhoto } from '@/lib/client/image';
import type { DocumentRow } from '@/lib/documents/types';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';
import { cn } from '@/lib/utils';

/** Takes photos, files and pasted images, one or several at a time. */
export function ScanBox({ onAdded }: { onAdded: (doc: DocumentRow) => void }) {
  const workspaceId = useWorkspaceStore((s) => s.currentWorkspace?.id);
  const picker = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [waiting, setWaiting] = useState(0);

  const add = async (files: FileList | File[] | null) => {
    const list = [...(files ?? [])].slice(0, 10);
    setWaiting((n) => n + list.length);
    for (const original of list) {
      try {
        const file = await shrinkPhoto(original).catch(() => original);
        if (!FILE_TYPES.includes(file.type)) throw new ApiError('unsupported_file');
        if (!file.size || file.size > MAX_FILE_BYTES) throw new ApiError('file_too_large');
        const form = new FormData();
        form.append('workspaceId', workspaceId!);
        form.append('file', file);
        onAdded(await api<DocumentRow>('/api/documents', form));
      } catch (error) {
        toast.error(`${original.name}: ${errorText(error)}`);
      } finally {
        setWaiting((n) => n - 1);
      }
    }
  };
  const input = (ref: React.RefObject<HTMLInputElement | null>, props: React.InputHTMLAttributes<HTMLInputElement>) => (
    <input ref={ref} type="file" className="hidden" tabIndex={-1} aria-hidden {...props} onChange={(e) => { void add(e.target.files); e.target.value = ''; }} />
  );

  return (
    <Block
      tone="blue" order={0} aria-label="Scan a paper"
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); void add(e.dataTransfer.files); }}
      onPaste={(e) => { if (e.clipboardData.files.length) { e.preventDefault(); void add(e.clipboardData.files); } }}
      className={cn('flex min-h-72 flex-col justify-between gap-8 transition-shadow lg:min-h-80', over && 'ring-4 ring-inset ring-[#FFD23F]')}
    >
      <div aria-hidden className="pointer-events-none absolute -bottom-16 right-[5%] hidden w-[24rem] md:flex">
        {[['bg-white', '-rotate-6 translate-y-6'], ['bg-[#FFD23F]', 'rotate-3'], ['bg-white', '-rotate-2 translate-y-10']].map(([color, tilt], i) => (
          <span key={i} className={cn('-ml-2 aspect-[5/8] w-1/3 rounded-2xl p-5 text-[#0E1116] transition-transform duration-300', color, tilt, over && '-translate-y-6')}><Lines widths={[90, 62, 80, 44, 74, 58]} /></span>
        ))}
      </div>
      <h2 className="display relative max-w-[11em] text-[2.6rem] sm:text-6xl" aria-live="polite">
        {waiting > 0 ? `Sending ${waiting === 1 ? 'your paper' : `${waiting} papers`}` : over ? 'Drop it here.' : 'Take a photo of the paper you keep moving around.'}
      </h2>
      <div className="relative flex flex-wrap items-center gap-x-5 gap-y-3">
        <div className="flex flex-wrap gap-3">
          <Button type="button" size="xl" onClick={() => camera.current?.click()} disabled={waiting > 0} className="hidden [@media(pointer:coarse)]:inline-flex"><Camera aria-hidden /> Take a photo</Button>
          <Button type="button" size="xl" onClick={() => picker.current?.click()} loading={waiting > 0} className="[@media(pointer:coarse)]:bg-secondary [@media(pointer:coarse)]:text-secondary-foreground"><FileUp aria-hidden /> Choose files</Button>
        </div>
        <p className="text-[15px] text-muted-foreground">or drop them here. PDF, Word, JPG or PNG, up to 4 MB.</p>
      </div>
      {input(picker, { multiple: true, accept: [...FILE_TYPES, 'image/webp'].join(',') })}
      {input(camera, { accept: 'image/*', capture: 'environment' })}
    </Block>
  );
}

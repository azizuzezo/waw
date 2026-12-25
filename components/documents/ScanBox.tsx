'use client';

import { useRef, useState } from 'react';
import { Camera, FileUp } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { FILE_TYPES, MAX_FILE_BYTES } from '@/lib/ai/message-types';
import { api, ApiError, errorText } from '@/lib/client/api';
import { shrinkPhoto } from '@/lib/client/image';
import type { DocumentRow } from '@/lib/documents/types';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';
import { cn } from '@/lib/utils';

/** Takes photos, files and pasted images, one or several at a time. */
export function ScanBox({ onAdded, compact }: { onAdded: (doc: DocumentRow) => void; compact?: boolean }) {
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
    <div
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); void add(e.dataTransfer.files); }}
      onPaste={(e) => { if (e.clipboardData.files.length) { e.preventDefault(); void add(e.clipboardData.files); } }}
      className={cn('flex flex-wrap items-center justify-between gap-x-8 gap-y-4 rounded-2xl bg-muted transition-shadow', compact ? 'p-4' : 'p-5 sm:p-6', over && 'ring-2 ring-primary')}
    >
      <div className="min-w-0 max-w-xl" aria-live="polite">
        {waiting > 0 ? (
          <p className="flex items-center gap-2.5 text-[15px] font-semibold"><Spinner className="text-primary" /> Sending {waiting === 1 ? 'your document' : `${waiting} documents`}</p>
        ) : (
          <>
            <p className="text-[15px] font-semibold">{over ? 'Drop it here' : 'Scan a bill, receipt, letter, contract or handwritten note'}</p>
            {!compact && <p className="mt-1 text-sm text-muted-foreground">Waw reads it, files it, and offers a reminder before anything is due. Drop files here or use the buttons. PDF, Word, JPG or PNG, up to 4 MB.</p>}
          </>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={() => picker.current?.click()} disabled={waiting > 0}><FileUp aria-hidden /> Choose files</Button>
        <Button type="button" variant="outline" onClick={() => camera.current?.click()} disabled={waiting > 0} className="hidden [@media(pointer:coarse)]:inline-flex"><Camera aria-hidden /> Take a photo</Button>
      </div>
      {input(picker, { multiple: true, accept: [...FILE_TYPES, 'image/webp'].join(',') })}
      {input(camera, { accept: 'image/*', capture: 'environment' })}
    </div>
  );
}

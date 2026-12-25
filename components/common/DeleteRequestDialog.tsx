'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field, fieldClass } from '@/components/ui/field';
import { api, errorText } from '@/lib/client/api';
import type { DeletionResourceType } from '@/types';

/**
 * Deleting work data needs an admin. A member sends a request; an admin
 * approves it in Team → Delete requests. Admins can delete right away.
 */
export function DeleteRequestDialog({ open, onClose, workspaceId, resourceType, resourceId, resourceTitle, isAdmin, onDone }: {
  open: boolean;
  onClose: () => void;
  workspaceId: string;
  resourceType: DeletionResourceType;
  resourceId: string;
  resourceTitle: string;
  isAdmin: boolean;
  onDone: () => void;
}) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const close = () => { setReason(''); onClose(); };

  const submit = async () => {
    setBusy(true);
    try {
      await api('/api/deletion-requests', {
        workspaceId, resourceType, resourceId, reason, direct: isAdmin,
      });
      toast.success(isAdmin ? 'Deleted.' : 'Delete request sent. An admin will review it.');
      setReason('');
      onDone();
      onClose();
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !busy && close()}>
      <DialogContent className="max-w-sm">
        <DialogHeader className="text-left">
          <DialogTitle>{isAdmin ? `Delete ${resourceTitle}?` : `Ask an admin to delete ${resourceTitle}?`}</DialogTitle>
          <DialogDescription>
            {isAdmin
              ? 'This removes it for good. If it was a mistake, cancel it instead.'
              : 'Nothing is removed yet. An admin has to approve it first. If it was a mistake, cancel it instead.'}
          </DialogDescription>
        </DialogHeader>
        <Field label="Why?" htmlFor="delete-reason" optional>
          <textarea id="delete-reason" value={reason} onChange={(e) => setReason(e.target.value)} rows={2} maxLength={500} className={fieldClass} placeholder="Wrong entry, duplicate..." />
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={close} disabled={busy}>Keep it</Button>
          <Button variant="destructive" onClick={submit} loading={busy}>{isAdmin ? 'Delete' : 'Send request'}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

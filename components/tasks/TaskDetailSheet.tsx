'use client';

import { useUIStore } from '@/lib/stores/ui-store';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';
import { useEffect, useState, useRef } from 'react';
import { Sheet, SheetContent, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { createClient } from '@/lib/db/client';
import { RichTextEditor, type RichTextValue } from '@/components/editor/RichTextEditor';
import { RichTextContent } from '@/components/editor/RichTextContent';
import { notifyCollaborationEmail } from '@/lib/client/notify-email';
import type { Task, Profile, TaskComment, TaskAttachment, TaskCollaborator } from '@/types';
import { AlarmClock, Ban, Check, Link2, Plus, RotateCcw, Trash2, X } from 'lucide-react';
import { DeleteRequestDialog } from '@/components/common/DeleteRequestDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Field, selectClass } from '@/components/ui/field';
import { Skeleton } from '@/components/ui/skeleton';
import { ReminderDialog, type ReminderDraft } from '@/components/reminders/ReminderDialog';
import { LegworkCard } from '@/components/tasks/LegworkCard';
import { StepList } from '@/components/tools/ToolOutput';
import { api, errorText, timezone } from '@/lib/client/api';
import type { ToolResult } from '@/lib/tools/registry';
import { toast } from 'sonner';
import { formatRelativeTime, extractMentionIds, formatFileSize, getInitials } from '@/lib/utils';
import { useTaskStatuses } from '@/lib/hooks/useTaskStatuses';
import { useWorkspaceRole } from '@/lib/hooks/useWorkspaceRole';
import { useCustomFields } from '@/lib/hooks/useCustomFields';
import { useRealtimeRefresh } from '@/lib/hooks/useRealtime';
import type { TaskCustomFieldValue } from '@/types';
import { useT } from '@/lib/i18n/useT';
import { taskPath, taskRef } from '@/lib/tasks/meta';

const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024; // 10MB

/** True when a Tiptap JSON document contains at least one image node. */
function hasImageNode(node: unknown): boolean {
  if (!node || typeof node !== 'object') return false;
  const n = node as { type?: string; content?: unknown[] };
  if (n.type === 'image') return true;
  return Array.isArray(n.content) && n.content.some(hasImageNode);
}

export function TaskDetailSheet() {
  const { taskDetailOpen, taskDetailId, setTaskDetailOpen } = useUIStore();
  const { currentWorkspace, currentUser } = useWorkspaceStore();
  const { canEdit, isAdmin } = useWorkspaceRole();
  const { statuses, doneKeys, defaultKey } = useTaskStatuses(currentWorkspace?.id);
  const { fields: customFields } = useCustomFields(currentWorkspace?.id);
  const t = useT('tasks');
  const tc = useT('common');

  const [task, setTask] = useState<Task | null>(null);
  const [loading, setLoading] = useState(false);

  // Edit states
  const [title, setTitle] = useState('');
  const descriptionRef = useRef<RichTextValue>({ json: null, text: '' });
  const [status, setStatus] = useState<any>('todo');
  const [priority, setPriority] = useState<any>('no_priority');
  const [dueDate, setDueDate] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  const [saving, setSaving] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [fieldValues, setFieldValues] = useState<Record<string, string>>({});

  // Comments states
  const [comments, setComments] = useState<TaskComment[]>([]);
  const commentRef = useRef<RichTextValue>({ json: null, text: '' });
  const [commentKey, setCommentKey] = useState(0); // bump to reset composer
  const [commentEmpty, setCommentEmpty] = useState(true);
  const [postingComment, setPostingComment] = useState(false);

  // Members for assignee dropdown — doubles as the @mention candidate list.
  const [members, setMembers] = useState<Profile[]>([]);
  const mentionUsers = members.map((m) => ({ id: m.id, label: m.full_name || m.email }));
  // Tracks the description's mention ids as of last load/save, so saving
  // only notifies newly-added mentions rather than re-notifying every time.
  const prevDescriptionMentionIds = useRef<string[]>([]);

  // Attachments
  const [attachments, setAttachments] = useState<TaskAttachment[]>([]);
  const [uploading, setUploading] = useState(false);
  const [deletingAttachmentId, setDeletingAttachmentId] = useState<string | null>(null);
  const [reminder, setReminder] = useState<ReminderDraft | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Collaborators — additional people looped in beyond the single assignee.
  const [collaborators, setCollaborators] = useState<TaskCollaborator[]>([]);
  const [addCollabOpen, setAddCollabOpen] = useState(false);
  const [addingCollabId, setAddingCollabId] = useState<string | null>(null);
  const [removingCollabId, setRemovingCollabId] = useState<string | null>(null);

  const db = createClient();

  // Latest local form values, so a remote update only overwrites fields the
  // user hasn't started editing.
  const formRef = useRef({ title, status, priority, dueDate, assigneeId });
  formRef.current = { title, status, priority, dueDate, assigneeId };
  const taskRowRef = useRef<Task | null>(null);
  taskRowRef.current = task;

  // Live-sync the task row itself.
  useRealtimeRefresh(
    [{ table: 'tasks', filter: `id=eq.${taskDetailId}` }],
    async () => {
      if (!taskDetailId || !taskDetailOpen) return;
      const { data } = await db
        .from('tasks')
        .select('*, assignee:assignee_id(id, full_name, avatar_url), creator:created_by(id, full_name, avatar_url, email)')
        .eq('id', taskDetailId)
        .maybeSingle();
      if (!data) return;
      const row = data as Task;
      const prev = taskRowRef.current;
      setTask(row);
      if (prev && !saving) {
        const f = formRef.current;
        const untouched =
          f.title === prev.title &&
          f.status === prev.status &&
          f.priority === prev.priority &&
          (f.dueDate || '') === (prev.due_date || '') &&
          (f.assigneeId || '') === (prev.assignee_id || '');
        if (untouched) {
          setTitle(row.title);
          setStatus(row.status);
          setPriority(row.priority);
          setDueDate(row.due_date || '');
          setAssigneeId(row.assignee_id || '');
          descriptionRef.current = { json: row.description ?? null, text: row.description_text || '' };
        }
      }
    },
    !!taskDetailId && taskDetailOpen,
  );

  // Live-sync comments, attachments, collaborators, custom values and roster.
  useRealtimeRefresh(
    [
      { table: 'task_comments', filter: `task_id=eq.${taskDetailId}` },
      { table: 'task_attachments', filter: `task_id=eq.${taskDetailId}` },
      { table: 'task_collaborators', filter: `task_id=eq.${taskDetailId}` },
      { table: 'task_custom_field_values', filter: `task_id=eq.${taskDetailId}` },
      { table: 'workspace_members', filter: `workspace_id=eq.${currentWorkspace?.id}` },
    ],
    async () => {
      if (!taskDetailId || !taskDetailOpen) return;
      const [cRes, aRes, colRes, fvRes, mRes] = await Promise.all([
        db.from('task_comments').select('*, user:profiles(full_name, avatar_url)').eq('task_id', taskDetailId).order('created_at', { ascending: true }),
        db.from('task_attachments').select('*, uploader:uploaded_by(full_name, avatar_url)').eq('task_id', taskDetailId).order('created_at', { ascending: true }),
        db.from('task_collaborators').select('*, profile:user_id(full_name, avatar_url, email)').eq('task_id', taskDetailId).order('created_at', { ascending: true }),
        db.from('task_custom_field_values').select('field_id, value').eq('task_id', taskDetailId),
        currentWorkspace?.id
          ? db.from('workspace_members').select('profiles(*)').eq('workspace_id', currentWorkspace.id)
          : Promise.resolve({ data: [] }),
      ]);
      setComments((cRes.data as any[]) || []);
      setAttachments((aRes.data as TaskAttachment[]) || []);
      setCollaborators((colRes.data as TaskCollaborator[]) || []);
      const fv: Record<string, string> = {};
      ((fvRes.data as Pick<TaskCustomFieldValue, 'field_id' | 'value'>[]) || []).forEach((row) => {
        fv[row.field_id] = row.value == null ? '' : String(row.value);
      });
      setFieldValues(fv);
      const profileData = (mRes.data as any[])?.map((m) => m.profiles).filter(Boolean) as Profile[];
      if (profileData) setMembers(profileData);
    },
    !!taskDetailId && taskDetailOpen,
  );

  // Load task detail
  useEffect(() => {
    if (!taskDetailId || !taskDetailOpen) return;

    async function loadTaskAndMembers() {
      try {
        setLoading(true);

        // 1. Load task data
        const { data: taskData, error: taskErr } = await db
          .from('tasks')
          .select('*, assignee:assignee_id(id, full_name, avatar_url), creator:created_by(id, full_name, avatar_url, email)')
          .eq('id', taskDetailId)
          .single();

        if (taskErr) throw taskErr;
        setTask(taskData as Task);
        setTitle(taskData.title);
        descriptionRef.current = {
          json: taskData.description ?? null,
          text: taskData.description_text || '',
        };
        prevDescriptionMentionIds.current = extractMentionIds(taskData.description ?? null);
        setStatus(taskData.status);
        setPriority(taskData.priority);
        setDueDate(taskData.due_date || '');
        setAssigneeId(taskData.assignee_id || '');

        // 2. Load comments
        const { data: commentsData } = await db
          .from('task_comments')
          .select('*, user:profiles(full_name, avatar_url)')
          .eq('task_id', taskDetailId)
          .order('created_at', { ascending: true });

        setComments((commentsData as any[]) || []);

        // 3. Load workspace members for assignments
        const { data: wsMembers } = await db
          .from('workspace_members')
          .select('profiles(*)')
          .eq('workspace_id', currentWorkspace?.id);

        const profileData = wsMembers?.map((m: any) => m.profiles).filter(Boolean) as Profile[];
        setMembers(profileData || []);

        // 4. Load this task's custom field values, if any workspace has any defined.
        const { data: fvData } = await db
          .from('task_custom_field_values')
          .select('field_id, value')
          .eq('task_id', taskDetailId);
        const fv: Record<string, string> = {};
        ((fvData as Pick<TaskCustomFieldValue, 'field_id' | 'value'>[]) || []).forEach((row) => {
          fv[row.field_id] = row.value == null ? '' : String(row.value);
        });
        setFieldValues(fv);

        // 5. Load attachments
        const { data: attData } = await db
          .from('task_attachments')
          .select('*, uploader:uploaded_by(full_name, avatar_url)')
          .eq('task_id', taskDetailId)
          .order('created_at', { ascending: true });
        setAttachments((attData as TaskAttachment[]) || []);

        // 6. Load collaborators
        const { data: collabData } = await db
          .from('task_collaborators')
          .select('*, profile:user_id(full_name, avatar_url, email)')
          .eq('task_id', taskDetailId)
          .order('created_at', { ascending: true });
        setCollaborators((collabData as TaskCollaborator[]) || []);
      } catch (err: any) {
        console.error('Error loading task details:', err);
        toast.error(t('loadErrorToast'));
      } finally {
        setLoading(false);
      }
    }

    loadTaskAndMembers();
  }, [taskDetailId, taskDetailOpen, currentWorkspace]);

  // Save changes handler
  const handleSave = async () => {
    if (!task || !canEdit) return;
    setSaving(true);
    try {
      const { data, error } = await db
        .from('tasks')
        .update({
          title,
          description: descriptionRef.current.json,
          description_text: descriptionRef.current.text,
          status,
          priority,
          due_date: dueDate || null,
          assignee_id: assigneeId || null,
          completed_at: doneKeys.has(status) ? (task.completed_at || new Date().toISOString()) : null,
        })
        .eq('id', task.id)
        .select()
        .single();

      if (error) throw error;

      // Save custom field values (one upsert per field that has a value).
      const rows = customFields
        .filter((f) => (fieldValues[f.id] ?? '').trim() !== '')
        .map((f) => ({ task_id: task.id, field_id: f.id, value: fieldValues[f.id] }));
      if (rows.length) {
        await db.from('task_custom_field_values').upsert(rows, { onConflict: 'task_id,field_id' });
      }

      // Notify anyone newly @mentioned in the description since last save.
      const newMentionIds = extractMentionIds(descriptionRef.current.json);
      const addedMentionIds = newMentionIds.filter(
        (id) => !prevDescriptionMentionIds.current.includes(id) && id !== currentUser?.id
      );
      if (addedMentionIds.length && currentUser && currentWorkspace) {
        await db.from('notifications').insert(
          addedMentionIds.map((userId) => ({
            user_id: userId,
            type: 'mention',
            title: t('mentionNotificationTitle'),
            body: t('mentionNotificationBody')
              .replace('{name}', currentUser.full_name || currentUser.email)
              .replace('{title}', title),
            link: taskPath(currentWorkspace.slug, task.task_number),
            actor_id: currentUser.id,
            workspace_id: currentWorkspace.id,
          }))
        );
      }
      prevDescriptionMentionIds.current = newMentionIds;

      // Email the people who need to know: newly mentioned users, and the
      // task creator when the status changed. In-app notifications above
      // already handle the on-site bell.
      if (currentWorkspace) {
        if (addedMentionIds.length) {
          notifyCollaborationEmail({
            workspaceId: currentWorkspace.id,
            taskId: task.id,
            recipientIds: addedMentionIds,
            kind: 'mention',
            taskTitle: title,
            location: 'description',
          });
        }
        if (status !== task.status && task.creator && task.creator.id !== currentUser?.id) {
          notifyCollaborationEmail({
            workspaceId: currentWorkspace.id,
            taskId: task.id,
            recipientIds: [task.creator.id],
            kind: 'status',
            taskTitle: title,
            detail: statuses.find((s) => s.key === status)?.name || status,
          });
        }
      }

      toast.success(t('saveSuccessToast'));
      // Trigger a window event or update parent list indirectly
      window.dispatchEvent(new Event('task-updated'));
    } catch (err: any) {
      toast.error(tc('errorContactSupport'));
    } finally {
      setSaving(false);
    }
  };

  // One-click shortcut to the workspace's "done" column (and back again).
  const isDone = !!task && doneKeys.has(task.status);
  const isCancelled = task?.status === 'cancelled';
  const handleToggleComplete = async () => {
    if (!task || !canEdit) return;
    const next = isDone
      ? (statuses.find((s) => !s.is_done)?.key ?? defaultKey)
      : statuses.find((s) => s.is_done)?.key;
    if (!next) {
      toast.error(t('noDoneColumnToast'));
      return;
    }
    setCompleting(true);
    try {
      const completedAt = isDone ? null : new Date().toISOString();
      const { error } = await db
        .from('tasks')
        .update({ status: next, completed_at: completedAt })
        .eq('id', task.id);
      if (error) throw error;

      setTask({ ...task, status: next, completed_at: completedAt });
      setStatus(next);

      if (currentWorkspace && task.creator && task.creator.id !== currentUser?.id) {
        notifyCollaborationEmail({
          workspaceId: currentWorkspace.id,
          taskId: task.id,
          recipientIds: [task.creator.id],
          kind: 'status',
          taskTitle: task.title,
          detail: statuses.find((s) => s.key === next)?.name || next,
        });
      }

      toast.success(isDone ? t('reopenToast') : t('markCompleteToast'));
      window.dispatchEvent(new Event('task-updated'));
    } catch {
      toast.error(tc('errorContactSupport'));
    } finally {
      setCompleting(false);
    }
  };

  // Cancel instead of delete: the task moves to the Cancelled column and can
  // be restored. Deleting it for good needs an admin's approval.
  const handleCancel = async () => {
    if (!task || !canEdit) return;
    setCancelling(true);
    try {
      const { error } = await db.from('tasks').update({ status: 'cancelled', completed_at: null }).eq('id', task.id);
      if (error) throw error;
      setTask({ ...task, status: 'cancelled', completed_at: null });
      setStatus('cancelled');
      toast.success('Task cancelled. You can restore it from the Cancelled column.');
      window.dispatchEvent(new Event('task-updated'));
    } catch {
      toast.error(tc('errorContactSupport'));
    } finally {
      setCancelling(false);
    }
  };
  const handleRestore = async () => {
    if (!task || !canEdit) return;
    const next = statuses.find((s) => !s.is_done && s.key !== 'cancelled')?.key ?? defaultKey;
    setCancelling(true);
    try {
      const { error } = await db.from('tasks').update({ status: next, completed_at: null }).eq('id', task.id);
      if (error) throw error;
      setTask({ ...task, status: next, completed_at: null });
      setStatus(next);
      toast.success('Task restored.');
      window.dispatchEvent(new Event('task-updated'));
    } catch {
      toast.error(tc('errorContactSupport'));
    } finally {
      setCancelling(false);
    }
  };

  const handleCopyLink = async () => {
    if (!task || !currentWorkspace) return;
    const url = `${window.location.origin}${taskPath(currentWorkspace.slug, task.task_number)}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success(t('copyLinkToast'));
    } catch {
      toast.error(tc('errorContactSupport'));
    }
  };

  // Upload an image pasted/attached in a comment into the private
  // `attachments` bucket (path starts with the task id, matching the
  // storage RLS policy) and return a signed URL for the editor.
  const uploadCommentImage = async (file: File) => {
    if (!task || !currentUser) return null;
    if (!file.type.startsWith('image/')) {
      toast.error(t('commentImageOnlyToast'));
      return null;
    }
    if (file.size > MAX_ATTACHMENT_BYTES) {
      toast.error(t('attachmentTooLargeToast'));
      return null;
    }
    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_') || 'image.png';
      const path = `${task.id}/${crypto.randomUUID()}-${safeName}`;
      const { error } = await db.storage.from('attachments').upload(path, file);
      if (error) throw error;
      return { src: db.storage.from('attachments').privateUrl(path), storagePath: path };
    } catch {
      toast.error(t('commentImageUploadErrorToast'));
      return null;
    }
  };

  // Post comment
  const handlePostComment = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const { json, text } = commentRef.current;
    const hasImage = hasImageNode(json);
    if ((!text.trim() && !hasImage) || !task || !currentUser || !canEdit) return;
    setPostingComment(true);

    try {
      const { data, error } = await db
        .from('task_comments')
        .insert({
          task_id: task.id,
          user_id: currentUser.id,
          body: json ?? { type: 'doc', content: [] },
          body_text: text,
        })
        .select('*, user:profiles(full_name, avatar_url)')
        .single();

      if (error) throw error;

      setComments((prev) => [...prev, data as TaskComment]);

      // Notify anyone @mentioned in this comment.
      const commentMentionIds = extractMentionIds(json).filter((id) => id !== currentUser.id);
      if (commentMentionIds.length && currentWorkspace) {
        await db.from('notifications').insert(
          commentMentionIds.map((userId) => ({
            user_id: userId,
            type: 'mention',
            title: t('mentionCommentNotificationTitle'),
            body: t('mentionCommentNotificationBody')
              .replace('{name}', currentUser.full_name || currentUser.email)
              .replace('{title}', task.title),
            link: taskPath(currentWorkspace.slug, task.task_number),
            actor_id: currentUser.id,
            workspace_id: currentWorkspace.id,
          }))
        );
      }

      // Email the creator about the reply, plus anyone newly @mentioned.
      if (currentWorkspace) {
        const creatorId = task.creator?.id;
        if (creatorId && creatorId !== currentUser.id) {
          notifyCollaborationEmail({
            workspaceId: currentWorkspace.id,
            taskId: task.id,
            recipientIds: [creatorId],
            kind: 'comment',
            taskTitle: task.title,
            detail: (text || (hasImage ? '[image]' : '')).slice(0, 300),
          });
        }
        if (commentMentionIds.length) {
          notifyCollaborationEmail({
            workspaceId: currentWorkspace.id,
            taskId: task.id,
            recipientIds: commentMentionIds,
            kind: 'mention',
            taskTitle: task.title,
            location: 'comment',
          });
        }
      }

      commentRef.current = { json: null, text: '' };
      setCommentEmpty(true);
      setCommentKey((k) => k + 1); // reset composer
      toast.success(t('commentSuccessToast'));
    } catch (err: any) {
      toast.error(tc('errorContactSupport'));
    } finally {
      setPostingComment(false);
    }
  };

  // Upload attachment
  const handleUploadAttachment = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // allow re-selecting the same file later
    if (!file || !task || !currentUser || !canEdit) return;

    if (file.size > MAX_ATTACHMENT_BYTES) {
      toast.error(t('attachmentTooLargeToast'));
      return;
    }

    setUploading(true);
    try {
      const path = `${task.id}/${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
      const { error: uploadErr } = await db.storage.from('attachments').upload(path, file);
      if (uploadErr) throw uploadErr;

      const { data, error } = await db
        .from('task_attachments')
        .insert({
          task_id: task.id,
          uploaded_by: currentUser.id,
          storage_path: path,
          name: file.name,
          size_bytes: file.size,
          mime_type: file.type || null,
        })
        .select('*, uploader:uploaded_by(full_name, avatar_url)')
        .single();
      if (error) throw error;

      setAttachments((prev) => [...prev, data as TaskAttachment]);
      toast.success(t('attachmentUploadSuccessToast'));
    } catch (err: any) {
      toast.error(tc('errorContactSupport'));
    } finally {
      setUploading(false);
    }
  };

  // Download attachment: the route checks access, then redirects to the file.
  const handleDownloadAttachment = (attachment: TaskAttachment) => {
    window.open(db.storage.from('attachments').privateUrl(attachment.storage_path), '_blank');
  };

  // Delete attachment
  const handleDeleteAttachment = async (attachment: TaskAttachment) => {
    if (!canEdit) return;
    setDeletingAttachmentId(attachment.id);
    try {
      // Removes both the file and its row.
      const { error } = await db.storage.from('attachments').remove(attachment.storage_path);
      if (error) throw error;
      setAttachments((prev) => prev.filter((a) => a.id !== attachment.id));
      toast.success(t('attachmentDeleteSuccessToast'));
    } catch (err: any) {
      toast.error(tc('errorContactSupport'));
    } finally {
      setDeletingAttachmentId(null);
    }
  };

  // Add a collaborator to this task + notify them.
  const handleAddCollaborator = async (userId: string) => {
    if (!task || !currentWorkspace || !currentUser || !canEdit) return;
    setAddingCollabId(userId);
    try {
      const { data, error } = await db
        .from('task_collaborators')
        .insert({ task_id: task.id, user_id: userId, added_by: currentUser.id })
        .select('*, profile:user_id(full_name, avatar_url, email)')
        .single();
      if (error) throw error;

      setCollaborators((prev) => [...prev, data as TaskCollaborator]);

      if (userId !== currentUser.id) {
        await db.from('notifications').insert({
          user_id: userId,
          type: 'task_collaborator',
          title: t('collaboratorNotificationTitle'),
          body: t('collaboratorNotificationBody')
            .replace('{name}', currentUser.full_name || currentUser.email)
            .replace('{title}', task.title),
          link: taskPath(currentWorkspace.slug, task.task_number),
          actor_id: currentUser.id,
          workspace_id: currentWorkspace.id,
        });
      }

      toast.success(t('collaboratorAddedToast'));
    } catch (err: any) {
      toast.error(tc('errorContactSupport'));
    } finally {
      setAddingCollabId(null);
    }
  };

  // Remove a collaborator from this task.
  const handleRemoveCollaborator = async (collab: TaskCollaborator) => {
    if (!canEdit) return;
    setRemovingCollabId(collab.id);
    try {
      const { error } = await db.from('task_collaborators').delete().eq('id', collab.id);
      if (error) throw error;
      setCollaborators((prev) => prev.filter((c) => c.id !== collab.id));
      toast.success(t('collaboratorRemovedToast'));
    } catch (err: any) {
      toast.error(tc('errorContactSupport'));
    } finally {
      setRemovingCollabId(null);
    }
  };

  const addableCollabMembers = members.filter((m) => !collaborators.some((c) => c.user_id === m.id));

  return (
    <Sheet open={taskDetailOpen} onOpenChange={(open) => setTaskDetailOpen(open, null)}>
      <SheetContent className="w-full overflow-y-auto p-0 sm:max-w-xl">
        {loading ? (
          <div className="space-y-4 p-7"><SheetTitle className="sr-only">Loading task</SheetTitle><Skeleton className="h-6 w-2/3" /><Skeleton className="h-40" /><Skeleton className="h-24" /></div>
        ) : !task ? (
          <div className="p-7"><SheetTitle>Task not found</SheetTitle><p className="mt-2 text-sm text-muted-foreground">It may have been deleted.</p></div>
        ) : (
          <div className="space-y-8 px-5 pb-10 pt-5 sm:px-7">
            <header>
              <div className="flex min-h-9 flex-wrap items-center gap-1 pr-12">
                {canEdit && (isCancelled
                  ? <Button type="button" size="sm" variant="outline" onClick={handleRestore} loading={cancelling} className="h-9"><RotateCcw aria-hidden /> Restore task</Button>
                  : <Button type="button" size="sm" variant={isDone ? 'outline' : 'default'} onClick={handleToggleComplete} loading={completing} className="h-9">
                      {isDone ? <RotateCcw aria-hidden /> : <Check aria-hidden />} {isDone ? 'Open again' : 'Mark as done'}
                    </Button>)}
                {canEdit && !isCancelled && <Button type="button" size="sm" variant="ghost" className="h-9" onClick={handleCancel} loading={cancelling}><Ban aria-hidden /> Cancel task</Button>}
                <Button type="button" size="sm" variant="ghost" className="h-9" onClick={() => setReminder({ title: task.title, taskId: task.id })}><AlarmClock aria-hidden /> Remind me</Button>
                <Button type="button" size="icon" variant="ghost" className="h-9 w-9" onClick={handleCopyLink} aria-label="Copy link to this task" title="Copy link"><Link2 aria-hidden /></Button>
                {canEdit && <Button type="button" size="sm" variant="ghost" className="h-9 text-destructive hover:text-destructive" onClick={() => setDeleteOpen(true)}><Trash2 aria-hidden /> {isAdmin ? 'Delete' : 'Ask to delete'}</Button>}
              </div>
              <SheetTitle className="sr-only">Task {taskRef(task.task_number)}</SheetTitle>
              <textarea
                aria-label="Title" value={title} rows={1} maxLength={300} disabled={!canEdit} onChange={(e) => setTitle(e.target.value.replace(/\n/g, ' '))}
                className="grow -mx-2 mt-4 w-[calc(100%+1rem)] resize-none rounded-xl bg-transparent px-2 py-1 text-3xl font-semibold leading-[1.08] tracking-[-0.04em] outline-none hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring disabled:hover:bg-transparent"
              />
              <SheetDescription className="mt-2 text-[15px]">
                {taskRef(task.task_number)} by {task.creator?.full_name || task.creator?.email || 'someone'}, changed {formatRelativeTime(task.updated_at)}
              </SheetDescription>
            </header>

            {canEdit && !isDone && !isCancelled && <LegworkCard key={`legwork-${task.id}`} task={task} />}

            <div className="grid grid-cols-2 gap-x-4 gap-y-4">
              <Field label="Status" htmlFor="task-status"><select id="task-status" value={status} disabled={!canEdit} onChange={(e) => setStatus(e.target.value)} className={selectClass}>{statuses.map((s) => <option key={s.key} value={s.key}>{s.name}</option>)}</select></Field>
              <Field label="Due" htmlFor="task-due"><Input id="task-due" type="date" value={dueDate} disabled={!canEdit} onChange={(e) => setDueDate(e.target.value)} /></Field>
              <Field label="Priority" htmlFor="task-priority">
                <select id="task-priority" value={priority} disabled={!canEdit} onChange={(e) => setPriority(e.target.value)} className={selectClass}>
                  <option value="no_priority">None</option><option value="urgent">Urgent</option><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option>
                </select>
              </Field>
              <Field label="Assignee" htmlFor="task-assignee"><select id="task-assignee" value={assigneeId} disabled={!canEdit} onChange={(e) => setAssigneeId(e.target.value)} className={selectClass}><option value="">Nobody</option>{members.map((m) => <option key={m.id} value={m.id}>{m.full_name || m.email}</option>)}</select></Field>
              {customFields.map((f) => (
                <Field key={f.id} label={f.name} htmlFor={`field-${f.id}`}>
                  {f.field_type === 'select' ? (
                    <select id={`field-${f.id}`} value={fieldValues[f.id] || ''} disabled={!canEdit} onChange={(e) => setFieldValues((v) => ({ ...v, [f.id]: e.target.value }))} className={selectClass}><option value="">Not set</option>{f.options.map((o) => <option key={o}>{o}</option>)}</select>
                  ) : <Input id={`field-${f.id}`} type={f.field_type} value={fieldValues[f.id] || ''} disabled={!canEdit} onChange={(e) => setFieldValues((v) => ({ ...v, [f.id]: e.target.value }))} />}
                </Field>
              ))}
            </div>

            <section>
              <h3 className="mb-2 text-xl font-semibold tracking-[-0.03em]">Description</h3>
              <RichTextEditor key={`desc-${task.id}`} content={task.description ?? null} placeholder="What does done look like?" editable={canEdit} onChange={(value) => { descriptionRef.current = value; }} mentionUsers={mentionUsers} className="text-[15px]" />
              {canEdit && <Button onClick={handleSave} loading={saving} className="mt-4">Save changes</Button>}
            </section>

            {canEdit && !isDone && !isCancelled && <Unstuck key={`stuck-${task.id}`} task={task} />}

            <section>
              <div className="flex items-center justify-between">
                <h3 className="text-xl font-semibold tracking-[-0.03em]">Also working on this</h3>
                {canEdit && <Button type="button" size="sm" variant="ghost" className="-mr-3 h-9" onClick={() => setAddCollabOpen(true)}><Plus aria-hidden /> Add someone</Button>}
              </div>
              {collaborators.length === 0 ? <p className="text-sm text-muted-foreground">Nobody else yet.</p> : (
                <ul className="divide-y">
                  {collaborators.map((c) => (
                    <li key={c.id} className="flex items-center gap-2.5 py-1 text-sm">
                      <Avatar className="h-7 w-7"><AvatarImage src={c.profile?.avatar_url || ''} alt="" /><AvatarFallback className="text-[11px]">{getInitials(c.profile?.full_name)}</AvatarFallback></Avatar>
                      <span className="flex-1 truncate font-medium">{c.profile?.full_name || c.profile?.email}</span>
                      {canEdit && <SmallButton label={`Remove ${c.profile?.full_name || 'person'}`} disabled={removingCollabId === c.id} onClick={() => handleRemoveCollaborator(c)}><X className="h-4 w-4" aria-hidden /></SmallButton>}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section>
              <div className="flex items-center justify-between">
                <h3 className="text-xl font-semibold tracking-[-0.03em]">Files</h3>
                {canEdit && <Button type="button" variant="ghost" size="sm" className="-mr-3 h-9" onClick={() => fileInputRef.current?.click()} loading={uploading}><Plus aria-hidden /> Attach a file</Button>}
                <input ref={fileInputRef} type="file" className="hidden" onChange={handleUploadAttachment} />
              </div>
              {attachments.length === 0 ? <p className="text-sm text-muted-foreground">Nothing attached. Up to 10 MB per file.</p> : (
                <ul className="divide-y">
                  {attachments.map((a) => (
                    <li key={a.id} className="flex items-center gap-2 py-1.5">
                      <button type="button" onClick={() => handleDownloadAttachment(a)} className="min-w-0 flex-1 rounded text-left hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                        <span className="block truncate text-sm font-medium">{a.name}</span>
                        <span className="block text-[13px] text-muted-foreground">{formatFileSize(a.size_bytes)}, {a.uploader?.full_name || 'a teammate'}, {formatRelativeTime(a.created_at)}</span>
                      </button>
                      {canEdit && a.uploaded_by === currentUser?.id && <SmallButton label={`Delete ${a.name}`} disabled={deletingAttachmentId === a.id} onClick={() => handleDeleteAttachment(a)}><Trash2 className="h-4 w-4" aria-hidden /></SmallButton>}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section>
              <h3 className="text-xl font-semibold tracking-[-0.03em]">Comments</h3>
              <ul className="mt-2 space-y-4">
                {comments.map((c) => (
                  <li key={c.id} className="flex gap-3">
                    <Avatar className="mt-0.5 h-7 w-7"><AvatarImage src={c.user?.avatar_url || ''} alt="" /><AvatarFallback className="text-[11px]">{getInitials(c.user?.full_name)}</AvatarFallback></Avatar>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm"><span className="font-semibold">{c.user?.full_name || 'Teammate'}</span> <span className="text-[13px] text-muted-foreground">{formatRelativeTime(c.created_at)}</span></p>
                      <RichTextContent content={c.body} mentionUsers={mentionUsers} hrefForMention={() => `/${currentWorkspace?.slug || 'dashboard'}/team`} className="text-[15px] [&_p]:my-0" />
                    </div>
                  </li>
                ))}
              </ul>
              {canEdit && (
                <>
                  <RichTextEditor
                    key={`comment-${commentKey}`} content={null} placeholder="Write a comment, @ to mention" showToolbar={false}
                    onChange={(value) => {
                      commentRef.current = value;
                      const empty = !value.text.trim() && !hasImageNode(value.json);
                      if (empty !== commentEmpty) setCommentEmpty(empty);
                    }}
                    onSubmit={() => handlePostComment()} className="mt-4 border border-input bg-background text-[15px]" mentionUsers={mentionUsers} onImageUpload={uploadCommentImage} showImageButton
                  />
                  <Button type="button" variant="outline" className="mt-2" onClick={() => handlePostComment()} loading={postingComment} disabled={commentEmpty}>Post comment</Button>
                </>
              )}
            </section>
          </div>
        )}
      </SheetContent>

      <ReminderDialog draft={reminder} onClose={() => setReminder(null)} />
      {task && currentWorkspace && (
        <DeleteRequestDialog
          open={deleteOpen}
          onClose={() => setDeleteOpen(false)}
          workspaceId={currentWorkspace.id}
          resourceType="task"
          resourceId={task.id}
          resourceTitle={task.title}
          isAdmin={isAdmin}
          onDone={() => { setTaskDetailOpen(false, null); window.dispatchEvent(new Event('task-updated')); }}
        />
      )}
      <Dialog open={addCollabOpen} onOpenChange={setAddCollabOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader className="text-left"><DialogTitle>Add someone</DialogTitle><DialogDescription>They get a notification and can follow this task.</DialogDescription></DialogHeader>
          <ul className="max-h-72 divide-y overflow-y-auto">
            {addableCollabMembers.length === 0 && <li className="py-3 text-sm text-muted-foreground">Everyone in the workspace is already on it.</li>}
            {addableCollabMembers.map((m) => (
              <li key={m.id} className="flex items-center gap-3 py-2">
                <Avatar className="h-8 w-8"><AvatarImage src={m.avatar_url || ''} alt="" /><AvatarFallback className="text-xs">{getInitials(m.full_name)}</AvatarFallback></Avatar>
                <span className="min-w-0 flex-1 truncate text-sm font-medium">{m.full_name || m.email}</span>
                <Button size="sm" variant="outline" className="h-9" loading={addingCollabId === m.id} onClick={() => handleAddCollaborator(m.id)}>Add</Button>
              </li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>
    </Sheet>
  );
}

function SmallButton({ label, disabled, onClick, children }: { label: string; disabled?: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" aria-label={label} title={label} disabled={disabled} onClick={onClick} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50">{children}</button>;
}

/** Offers a five-minute first step for a task that is not moving. */
function Unstuck({ task }: { task: Task }) {
  const [result, setResult] = useState<Extract<ToolResult, { type: 'list' }> | null>(null);
  const [busy, setBusy] = useState(false);
  const ask = async () => {
    setBusy(true);
    try {
      setResult(await api('/api/tools/run', {
        workspaceId: task.workspace_id, tool: 'unstuck', timezone: timezone(),
        input: { task: [task.title, task.description_text].filter(Boolean).join('\n').slice(0, 4000), why: "Don't know where to start" },
      }));
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setBusy(false);
    }
  };
  if (result) return <section aria-live="polite" className="tone-sun rounded-3xl p-5"><p className="mb-4 text-[15px]">{result.intro}</p><StepList items={result.items} /></section>;
  return (
    <section className="flex flex-wrap items-center justify-between gap-3 tone-sun rounded-3xl px-5 py-4">
      <p className="text-sm"><span className="font-semibold">Not getting to it?</span> <span className="text-muted-foreground">Get a first step that takes five minutes.</span></p>
      <Button type="button" variant="outline" size="sm" className="h-9" onClick={ask} loading={busy}>Find my first step</Button>
    </section>
  );
}

'use client';

import { useEditor, EditorContent, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import Image from '@tiptap/extension-image';
import { TaskList } from '@tiptap/extension-task-list';
import { TaskItem } from '@tiptap/extension-task-item';
import { useEffect, useCallback, useRef, useState } from 'react';
import {
  Bold, Italic, Underline as UnderlineIcon, Strikethrough, Code,
  Heading1, Heading2, Heading3, List, ListOrdered, ListChecks,
  Quote, Link2, Minus, Undo2, Redo2, ImagePlus,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { createMentionExtension } from './mentionExtension';
import type { MentionItem } from './MentionList';

export interface RichTextValue {
  json: Record<string, unknown> | null;
  text: string;
}

export interface UploadedImage {
  src: string;
  storagePath?: string;
}

interface RichTextEditorProps {
  content?: Record<string, unknown> | null;
  placeholder?: string;
  editable?: boolean;
  showToolbar?: boolean;
  className?: string;
  /** Fires on every change with both Tiptap JSON and plaintext. */
  onChange?: (value: RichTextValue) => void;
  /** Submit on Cmd/Ctrl+Enter — handy for comment composers. */
  onSubmit?: () => void;
  /**
   * Workspace members typing "@" can tag. Omit entirely to disable mentions
   * (e.g. the Notes editor) — pass even an empty array while members are
   * still loading to keep the feature enabled for that call site.
   */
  mentionUsers?: MentionItem[];
  /**
   * Enables pasting/dropping images (and the toolbar image button). The
   * callback uploads the file and returns the URL to embed; returning null
   * cancels the insert.
   */
  onImageUpload?: (file: File) => Promise<UploadedImage | null>;
  /** Show a compact "Attach image" button even when the toolbar is hidden. */
  showImageButton?: boolean;
}

// Image node that also remembers the private storage path, so the read-only
// renderer can mint a fresh signed URL when the embedded one expires.
const ImageWithStorage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      storagePath: {
        default: null,
        parseHTML: (element: HTMLElement) => element.getAttribute('data-storage-path'),
        renderHTML: (attributes: Record<string, unknown>) =>
          attributes.storagePath ? { 'data-storage-path': attributes.storagePath } : {},
      },
    };
  },
});

function ToolbarButton({
  onClick, active, disabled, title, children,
}: {
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'h-7 w-7 inline-flex items-center justify-center rounded-md text-muted-foreground transition-colors',
        'hover:bg-accent hover:text-foreground disabled:opacity-40 disabled:pointer-events-none',
        active && 'bg-primary/10 text-primary',
      )}
    >
      {children}
    </button>
  );
}

function Toolbar({ editor, onPickImage }: { editor: Editor; onPickImage?: () => void }) {
  const setLink = useCallback(() => {
    const previous = editor.getAttributes('link').href as string | undefined;
    const url = window.prompt('Enter link URL', previous ?? 'https://');
    if (url === null) return;
    if (url === '') {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
      return;
    }
    editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run();
  }, [editor]);

  return (
    <div className="flex flex-wrap items-center gap-0.5 border-b border-border px-2 py-1.5 sticky top-0 bg-card/80 backdrop-blur-sm z-10 rounded-t-xl">
      <ToolbarButton title="Bold (Ctrl+B)" active={editor.isActive('bold')} onClick={() => editor.chain().focus().toggleBold().run()}><Bold className="h-4 w-4" /></ToolbarButton>
      <ToolbarButton title="Italic (Ctrl+I)" active={editor.isActive('italic')} onClick={() => editor.chain().focus().toggleItalic().run()}><Italic className="h-4 w-4" /></ToolbarButton>
      <ToolbarButton title="Underline" active={editor.isActive('underline')} onClick={() => editor.chain().focus().toggleUnderline().run()}><UnderlineIcon className="h-4 w-4" /></ToolbarButton>
      <ToolbarButton title="Strikethrough" active={editor.isActive('strike')} onClick={() => editor.chain().focus().toggleStrike().run()}><Strikethrough className="h-4 w-4" /></ToolbarButton>
      <ToolbarButton title="Inline code" active={editor.isActive('code')} onClick={() => editor.chain().focus().toggleCode().run()}><Code className="h-4 w-4" /></ToolbarButton>

      <div className="mx-1 h-5 w-px bg-border" />

      <ToolbarButton title="Heading 1" active={editor.isActive('heading', { level: 1 })} onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}><Heading1 className="h-4 w-4" /></ToolbarButton>
      <ToolbarButton title="Heading 2" active={editor.isActive('heading', { level: 2 })} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}><Heading2 className="h-4 w-4" /></ToolbarButton>
      <ToolbarButton title="Heading 3" active={editor.isActive('heading', { level: 3 })} onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}><Heading3 className="h-4 w-4" /></ToolbarButton>

      <div className="mx-1 h-5 w-px bg-border" />

      <ToolbarButton title="Bullet list" active={editor.isActive('bulletList')} onClick={() => editor.chain().focus().toggleBulletList().run()}><List className="h-4 w-4" /></ToolbarButton>
      <ToolbarButton title="Numbered list" active={editor.isActive('orderedList')} onClick={() => editor.chain().focus().toggleOrderedList().run()}><ListOrdered className="h-4 w-4" /></ToolbarButton>
      <ToolbarButton title="Checklist" active={editor.isActive('taskList')} onClick={() => editor.chain().focus().toggleTaskList().run()}><ListChecks className="h-4 w-4" /></ToolbarButton>
      <ToolbarButton title="Quote" active={editor.isActive('blockquote')} onClick={() => editor.chain().focus().toggleBlockquote().run()}><Quote className="h-4 w-4" /></ToolbarButton>

      <div className="mx-1 h-5 w-px bg-border" />

      <ToolbarButton title="Link" active={editor.isActive('link')} onClick={setLink}><Link2 className="h-4 w-4" /></ToolbarButton>
      {onPickImage && (
        <ToolbarButton title="Insert image" onClick={onPickImage}><ImagePlus className="h-4 w-4" /></ToolbarButton>
      )}
      <ToolbarButton title="Divider" onClick={() => editor.chain().focus().setHorizontalRule().run()}><Minus className="h-4 w-4" /></ToolbarButton>

      <div className="mx-1 h-5 w-px bg-border" />

      <ToolbarButton title="Undo" disabled={!editor.can().undo()} onClick={() => editor.chain().focus().undo().run()}><Undo2 className="h-4 w-4" /></ToolbarButton>
      <ToolbarButton title="Redo" disabled={!editor.can().redo()} onClick={() => editor.chain().focus().redo().run()}><Redo2 className="h-4 w-4" /></ToolbarButton>
    </div>
  );
}

export function RichTextEditor({
  content,
  placeholder = 'Write something…',
  editable = true,
  showToolbar = true,
  className,
  onChange,
  onSubmit,
  mentionUsers,
  onImageUpload,
  showImageButton = false,
}: RichTextEditorProps) {
  const [uploadingImage, setUploadingImage] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const editorRef = useRef<Editor | null>(null);

  // Read live by the extension's `items()` on every keystroke, so a members
  // list that finishes loading after the editor mounts still shows up —
  // `extensions` below is only read once, at editor creation.
  const mentionUsersRef = useRef<MentionItem[]>(mentionUsers ?? []);
  mentionUsersRef.current = mentionUsers ?? [];
  const onImageUploadRef = useRef(onImageUpload);
  onImageUploadRef.current = onImageUpload;

  const uploadAndInsertImages = useCallback(async (files: File[]) => {
    const upload = onImageUploadRef.current;
    const ed = editorRef.current;
    if (!upload || !ed) return;
    const images = files.filter((f) => f.type.startsWith('image/'));
    if (images.length === 0) return;
    setUploadingImage(true);
    try {
      for (const file of images) {
        const uploaded = await upload(file);
        if (uploaded?.src) {
          ed.chain()
            .focus()
            .setImage({
              src: uploaded.src,
              alt: file.name,
              ...(uploaded.storagePath ? { storagePath: uploaded.storagePath } : {}),
            } as any)
            .run();
        }
      }
    } finally {
      setUploadingImage(false);
    }
  }, []);

  const editor = useEditor({
    immediatelyRender: false, // required for Next.js SSR — avoids hydration mismatch
    editable,
    extensions: [
      // StarterKit v3 already bundles Link, Underline and the list extensions.
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        link: {
          openOnClick: false,
          autolink: true,
          HTMLAttributes: { class: 'text-primary underline underline-offset-2' },
        },
      }),
      Placeholder.configure({ placeholder }),
      ImageWithStorage,
      TaskList,
      TaskItem.configure({ nested: true }),
      ...(mentionUsers
        ? [createMentionExtension(mentionUsersRef, 'No members found')]
        : []),
    ],
    content: content ?? '',
    editorProps: {
      attributes: {
        class: 'prose-sm max-w-none text-sm text-foreground leading-relaxed focus:outline-none px-1 py-3',
      },
      handleKeyDown: (_view, event) => {
        if (onSubmit && (event.metaKey || event.ctrlKey) && event.key === 'Enter') {
          event.preventDefault();
          onSubmit();
          return true;
        }
        return false;
      },
      handlePaste: (_view, event) => {
        if (!onImageUploadRef.current) return false;
        const fromFiles = Array.from(event.clipboardData?.files || []);
        const fromItems = Array.from(event.clipboardData?.items || [])
          .filter((item) => item.kind === 'file')
          .map((item) => item.getAsFile())
          .filter((f): f is File => Boolean(f));
        const files = [...fromFiles, ...fromItems].filter((f) => f.type.startsWith('image/'));
        if (files.length === 0) return false;
        event.preventDefault();
        void uploadAndInsertImages(files);
        return true;
      },
      handleDrop: (_view, event) => {
        if (!onImageUploadRef.current) return false;
        const files = Array.from(event.dataTransfer?.files || []).filter((f) => f.type.startsWith('image/'));
        if (files.length === 0) return false;
        event.preventDefault();
        void uploadAndInsertImages(files);
        return true;
      },
    },
    onUpdate: ({ editor }) => {
      onChange?.({ json: editor.getJSON() as Record<string, unknown>, text: editor.getText() });
    },
  });

  editorRef.current = editor;

  // Keep editor in sync when the `content` prop changes to a different document
  // (e.g. selecting a different note). Guard against feedback loops.
  useEffect(() => {
    if (!editor) return;
    const incoming = JSON.stringify(content ?? '');
    const current = JSON.stringify(editor.getJSON());
    if (incoming !== current && content !== undefined) {
      editor.commands.setContent(content ?? '', { emitUpdate: false });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [content, editor]);

  useEffect(() => {
    editor?.setEditable(editable);
  }, [editable, editor]);

  if (!editor) {
    return <div className={cn('tiptap-editor min-h-[120px] animate-pulse rounded-xl bg-muted/30', className)} />;
  }

  return (
    <div className={cn('tiptap-editor rounded-xl', editable && showToolbar && 'border border-border bg-card/40', className)}>
      {editable && showToolbar && (
        <Toolbar
          editor={editor}
          onPickImage={onImageUpload ? () => imageInputRef.current?.click() : undefined}
        />
      )}
      {onImageUpload && (
        <input
          ref={imageInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const files = Array.from(e.target.files || []);
            e.target.value = '';
            if (files.length) void uploadAndInsertImages(files);
          }}
        />
      )}
      <EditorContent editor={editor} />
      {editable && onImageUpload && showImageButton && (
        <div className="flex items-center gap-1 border-t border-border px-2 py-1.5">
          <button
            type="button"
            onClick={() => imageInputRef.current?.click()}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <ImagePlus className="h-3.5 w-3.5" />
            {'Attach image'}
          </button>
        </div>
      )}
      {uploadingImage && (
        <div className="px-2 pb-2 text-[10px] font-medium text-muted-foreground">
          {'Uploading image…'}
        </div>
      )}
    </div>
  );
}

export default RichTextEditor;

'use client';

/**
 * Files live in Neon Object Storage. The browser asks /api/files for a
 * presigned upload, then sends the bytes directly to the bucket.
 */
const fileUrl = (bucket: string, path: string) =>
  `/api/files/${bucket}/${path.split('/').map(encodeURIComponent).join('/')}`;

export const storage = {
  from: (bucket: 'avatars' | 'attachments') => ({
    async upload(path: string, file: File) {
      const contentType = file.type || 'application/octet-stream';
      const res = await fetch(fileUrl(bucket, path), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contentType }),
      });
      if (!res.ok) return { error: new Error('Upload not allowed') };
      const { url, fields } = (await res.json()) as { url: string; fields: Record<string, string> };
      const form = new FormData();
      Object.entries(fields).forEach(([k, v]) => form.append(k, v));
      form.append('file', file);
      const put = await fetch(url, { method: 'POST', body: form });
      return { error: put.ok ? null : new Error('Upload failed') };
    },
    async remove(path: string) {
      const res = await fetch(fileUrl(bucket, path), { method: 'DELETE' });
      return { error: res.ok ? null : new Error('Delete failed') };
    },
    /** Same-origin link; the route checks access and redirects to the file. */
    privateUrl: (path: string) => fileUrl(bucket, path),
    publicUrl: (path: string) => `${process.env.NEXT_PUBLIC_NEON_STORAGE_URL}/${bucket}/${path}`,
  }),
};

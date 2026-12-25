'use client';

/** The browser's time zone, sent along so "tomorrow" means the right day. */
export const timezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Jakarta';

/** Local calendar day, YYYY-MM-DD. */
export const today = () => new Date().toLocaleDateString('en-CA');

const MESSAGES: Record<string, string> = {
  daily_limit: "You have used today's 60 AI requests. They reset tomorrow.",
  unsupported_file: 'That file type is not supported. Use a PDF, Word file, JPG or PNG.',
  file_too_large: 'That file is empty or larger than 4 MB.',
  read_failed: 'That document could not be read. Try a sharper photo with more light.',
  text_too_long: 'That text is too long. Keep it under 20,000 characters.',
  past_time: 'That time has already passed.',
  bad_phone: 'Enter the full number with its country code, like +62 812 3456 7890.',
  whatsapp_unavailable: 'Waw on WhatsApp is offline right now. Try again in a few minutes.',
  too_many_codes: 'Too many codes for today. Try again tomorrow.',
  wrong_code: 'That code is not right. Check the latest message from Waw.',
  code_expired: 'That code has expired. Ask for a new one.',
  need_two_options: 'Write at least two options, one per line.',
  speak_failed: 'That could not be read aloud. Try again.',
  unauthorized: 'You have been signed out. Reload the page to sign in again.',
};

export class ApiError extends Error {
  constructor(public code: string) {
    super(MESSAGES[code] ?? 'Something went wrong. Please try again.');
  }
}

/** Calls our API. Throws an ApiError whose message can be shown as is. */
export async function api<T>(url: string, body?: unknown, method = body === undefined ? 'GET' : 'POST'): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method,
      ...(body instanceof FormData ? { body }
        : body !== undefined && { body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } }),
    });
  } catch {
    throw new Error('No connection. Check your internet and try again.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.error);
  return data;
}

export const errorText = (error: unknown) =>
  error instanceof Error ? error.message : 'Something went wrong. Please try again.';

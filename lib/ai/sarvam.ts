import 'server-only';

/** Thin client for the Sarvam APIs Waw uses. Docs: https://docs.sarvam.ai */
const BASE = 'https://api.sarvam.ai';

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const key = process.env.SARVAM_API_KEY;
  if (!key) throw new Error('SARVAM_API_KEY is not set');
  const res = await fetch(BASE + path, {
    ...init,
    headers: { 'api-subscription-key': key, ...init.headers },
    signal: AbortSignal.timeout(45_000),
  });
  if (!res.ok) throw new Error(`Sarvam ${path} ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return res.json();
}

const postJson = <T>(path: string, body: unknown) =>
  call<T>(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

// ── Sarvam Prism (Decisions API): typed answers with probabilities, no text to parse ─

export type Question =
  | { type: 'noul'; instructions: string }
  | { type: 'choice'; instructions: string; criteria: Record<string, string> };

export type Answer =
  | { type: 'noul'; noul: number }
  | { type: 'choice'; choice: string; probabilities: Record<string, number> };

export async function decide(state: unknown, questions: Record<string, Question>) {
  const { answers } = await postJson<{ answers: Record<string, Answer> }>('/v2/systemone', {
    model: 'clef', // Sarvam Prism's model ID on the Decisions API
    state,
    questions,
  });
  return {
    /** Probability from 0 to 1 that the answer is yes. */
    yes: (id: string) => {
      const a = answers[id];
      return a?.type === 'noul' ? a.noul : 0;
    },
    choice: (id: string) => {
      const a = answers[id];
      return a?.type === 'choice' ? a.choice : null;
    },
    /** Probability of each option, by criteria key. */
    odds: (id: string): Record<string, number> => {
      const a = answers[id];
      return a?.type === 'choice' ? a.probabilities : {};
    },
  };
}

// ── Token Factory (DeepSeek V4.1 Flash) and Sarvam 105B: writing, extraction and tool calls ─

export const SARVAM_105B = 'sarvam-105b';

export interface ToolCall { id: string; type: 'function'; function: { name: string; arguments: string } }

export type ChatMessage =
  | { role: 'system' | 'user'; content: string }
  | { role: 'assistant'; content: string | null; tool_calls?: ToolCall[] }
  | { role: 'tool'; tool_call_id: string; content: string };

export interface ToolSpec { name: string; description: string; parameters: object }

async function complete(body: object, model = 'deepseekv4.1-flash-1214') {
  const data = await postJson<{ choices: { message: { content: string | null; tool_calls?: ToolCall[] | null } }[] }>(
    '/v2/chat/completions',
    {
      model,
      reasoning_effort: 'none', // about 1s instead of 8s, with the same quality in our tests
      ...body,
    },
  );
  const message = data.choices[0]?.message;
  if (!message) throw new Error('Sarvam returned no answer');
  return message;
}

export const chat = (messages: ChatMessage[], tools?: ToolSpec[], toolChoice: 'auto' | 'required' = 'auto') =>
  complete({
    messages,
    max_tokens: 2000,
    temperature: 0.4,
    ...(tools && { tools: tools.map((fn) => ({ type: 'function', function: fn })), tool_choice: toolChoice }),
  });

export async function write(system: string, user: string, model = 'deepseekv4.1-flash-1214'): Promise<string> {
  const { content } = await complete({
    messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
    max_tokens: 2000,
    temperature: 0.4,
  }, model);
  if (!content?.trim()) throw new Error('Sarvam returned no text');
  return content.trim();
}

export async function extractJson<T>(system: string, user: string, schema: object): Promise<T> {
  const { content } = await complete({
    max_tokens: 6000,
    messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
    response_format: { type: 'json_schema', json_schema: { name: 'result', strict: true, schema } },
  });
  return JSON.parse(content ?? '') as T;
}

// ── Mayura (Sarvam Translate): Indian languages and English ─────────────────

export async function translate(text: string, target: string, source = 'auto'): Promise<string> {
  const { translated_text } = await postJson<{ translated_text: string }>('/translate', {
    input: text.slice(0, 1000),
    source_language_code: source,
    target_language_code: target,
    model: 'mayura:v1',
  });
  if (!translated_text?.trim()) throw new Error('Sarvam returned no translation');
  return translated_text.trim();
}

// ── Bulbul (text to speech): read a summary aloud ───────────────────────────

export async function speak(text: string, languageCode = 'en-IN'): Promise<string> {
  const { audios } = await postJson<{ audios: string[] }>('/text-to-speech', {
    text: text.slice(0, 2500),
    language_code: languageCode,
    model: 'bulbul:v4-flash',
    speaker: 'simran_en_customer',
    output_audio_codec: 'mp3',
  });
  const audio = audios?.[0];
  if (!audio) throw new Error('Sarvam returned no audio');
  return audio;
}

// ── Speech to text (Saaras): clips of up to 30 seconds ──────────────────────

export async function transcribe(audio: File): Promise<string> {
  const form = new FormData();
  form.append('file', audio, audio.name);
  form.append('model', 'saaras:v4');
  form.append('language_code', 'unknown');
  const { transcript } = await call<{ transcript: string }>('/speech-to-text', { method: 'POST', body: form });
  return transcript.trim();
}

// ── Document AI (Parse): PDFs, scans and photos to text ─────────────────────

export async function startParse(file: File): Promise<string> {
  const form = new FormData();
  form.append('file', file, file.name);
  form.append('language', 'en-IN');
  form.append('output_format', 'json');
  const { job_id } = await call<{ job_id: string }>('/doc-ai/v1/job/parse', { method: 'POST', body: form });
  return job_id;
}

interface ParseResults {
  documents: { pages: { page_num: number; blocks: { text: string; layout_tag: string; reading_order: number }[] }[] }[];
}

const PAGE_FURNITURE = new Set(['header', 'footer', 'page-number', 'folio']);

/** A table block arrives as HTML; the app wants plain rows of cells. */
const tableRows = (html: string) =>
  [...html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)]
    .map(([, row]) =>
      [...row.matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)].map(([, cell]) =>
        cell
          .replace(/<br\s*\/?>/gi, ' ')
          .replace(/<[^>]+>/g, '')
          .replace(/&nbsp;/g, ' ')
          .replace(/&lt;/g, '<')
          .replace(/&gt;/g, '>')
          .replace(/&amp;/g, '&')
          .trim(),
      ),
    )
    .filter((cells) => cells.some(Boolean));

export interface ParsedDocument { text: string; tables: string[][][] }

/** The document's text and tables once the job is done, or null while it runs. */
export async function readParse(jobId: string): Promise<ParsedDocument | null> {
  const path = `/doc-ai/v1/job/${encodeURIComponent(jobId)}`;
  const { status } = await call<{ status: string }>(`${path}/status`);
  if (status === 'failed' || status === 'rejected') throw new Error(`Document AI job ${status}`);
  if (status !== 'completed' && status !== 'partially_completed') return null;

  const { documents } = await call<ParseResults>(`${path}/results`);
  const tables: string[][][] = [];
  const text = documents
    .flatMap((doc) => doc.pages)
    .flatMap((page) => [...page.blocks].sort((a, b) => a.reading_order - b.reading_order))
    .filter((block) => !PAGE_FURNITURE.has(block.layout_tag))
    .map((block) => {
      if (block.layout_tag !== 'table') return block.text;
      const rows = tableRows(block.text);
      if (rows.length > 1) tables.push(rows);
      return rows.map((cells) => cells.join(' | ')).join('\n');
    })
    .join('\n\n')
    .trim();
  return { text, tables };
}

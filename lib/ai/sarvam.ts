import 'server-only';
import { SPOKEN } from './languages';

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

// ── Mayura and Sarvam Translate: 22 Indian languages and English ───────────

const MAYURA_LANGUAGES = new Set<string>(SPOKEN.map((l) => l.code));

/** Cuts text at sentence ends, so no piece is longer than the model takes. */
function pieces(text: string, max: number): string[] {
  const out: string[] = [];
  let rest = text;
  while (rest.length > max) {
    const head = rest.slice(0, max);
    const cut = Math.max(head.lastIndexOf('\n'), head.lastIndexOf('. ') + 1, head.lastIndexOf('। ') + 1);
    const at = cut > max / 3 ? cut : head.lastIndexOf(' ') > 0 ? head.lastIndexOf(' ') : max;
    out.push(rest.slice(0, at));
    rest = rest.slice(at);
  }
  return [...out, rest].filter((p) => p.trim());
}

/** Mayura detects the source language. The languages it lacks go through Sarvam Translate, from English. */
export async function translate(text: string, target: string): Promise<string> {
  const viaMayura = MAYURA_LANGUAGES.has(target);
  const english = viaMayura ? text : await translate(text, 'en-IN');
  const done = await Promise.all(pieces(english, viaMayura ? 1000 : 2000).map(async (input) => {
    const { translated_text } = await postJson<{ translated_text: string }>('/translate', {
      input,
      source_language_code: viaMayura ? 'auto' : 'en-IN',
      target_language_code: target,
      model: viaMayura ? 'mayura:v1' : 'sarvam-translate:v1',
    });
    return translated_text?.trim() ?? '';
  }));
  const result = done.join('\n').trim();
  if (!result) throw new Error('Sarvam returned no translation');
  return result;
}

// ── Bulbul (text to speech): read a text aloud ──────────────────────────────

/** Base64 MP3. English has its own persona; Bulbul v3 speaks the other languages. */
export async function speak(text: string, languageCode = 'en-IN'): Promise<string> {
  const voice = languageCode === 'en-IN'
    ? { model: 'bulbul:v4-flash', speaker: 'simran_en_customer' }
    : { model: 'bulbul:v3', speaker: 'priya' };
  const { audios } = await postJson<{ audios: string[] }>('/text-to-speech', {
    text: text.slice(0, 2500),
    language_code: languageCode,
    ...voice,
    output_audio_codec: 'mp3',
  });
  const audio = audios?.[0];
  if (!audio) throw new Error('Sarvam returned no audio');
  return audio;
}

// ── Speech, for clips of up to 30 seconds ───────────────────────────────────

/** Saaras writes down the words exactly as they were said. */
export async function transcribe(audio: File): Promise<string> {
  const form = new FormData();
  form.append('file', audio, audio.name);
  form.append('model', 'saaras:v4');
  form.append('language_code', 'unknown');
  const { transcript } = await call<{ transcript: string }>('/speech-to-text', { method: 'POST', body: form });
  return transcript.trim();
}

/**
 * Dictate writes down what the person meant: no fillers, only the corrected
 * version of a date, and the names it is given spelled their way.
 */
export async function dictate(audio: File, names: string[]): Promise<{ text: string; language: string | null }> {
  const form = new FormData();
  form.append('file', audio, audio.name);
  if (names.length) form.append('vocabulary', JSON.stringify(names.map((word) => ({ word }))));
  form.append('context', JSON.stringify({ text: 'Someone tells their to-do assistant what to add, edit, finish, delete, plan or look up.' }));
  const { text, language_code } = await call<{ text: string; language_code: string | null }>('/v2/dictate', { method: 'POST', body: form });
  return { text: text.trim(), language: language_code };
}

// ── Content Studio (Dubbing): a voice message in another language ───────────

/** Creates the job, hands over the recording and starts it. Returns the job's ID. */
export async function startDub(audio: File, target: string): Promise<string> {
  const { data } = await postJson<{ data: { job_id: string; upload_url: string } }>('/dubbing/jobs', {
    src_lang: 'auto',
    target_langs: [target === 'od-IN' ? 'or-IN' : target], // Dubbing has its own code for Odia
    export_options: ['audio', 'srt'],
    voice_cloning: true,
    num_speakers: 1,
    register: 'modern-colloquial',
    job_name: 'waw-voice-message',
  });
  const upload = await fetch(data.upload_url, {
    method: 'PUT',
    headers: { 'Content-Type': audio.type, 'x-ms-blob-type': 'BlockBlob' },
    body: await audio.arrayBuffer(),
    signal: AbortSignal.timeout(30_000),
  });
  if (!upload.ok) throw new Error(`Dubbing upload ${upload.status}`);
  await postJson(`/dubbing/jobs/${encodeURIComponent(data.job_id)}/start`, {});
  return data.job_id;
}

export interface Dub { url: string; text: string }

/** The spoken message and its words once both are ready, or null while the job runs. */
export async function readDub(jobId: string): Promise<Dub | null> {
  const path = `/dubbing/jobs/${encodeURIComponent(jobId)}`;
  const { data: live } = await call<{ data: { status: string; error_message: string | null } }>(`${path}/live-status`);
  if (live.status === 'failed') throw new Error(`Dubbing failed: ${live.error_message}`);
  if (live.status !== 'completed') return null;

  const { data } = await call<{ data: { exports: { export_type: string; status: string; download_url?: string | null }[] } }>(`${path}/export-status`);
  if (data.exports.some((e) => e.status === 'failed')) throw new Error('Dubbing export failed');
  const link = (type: string) => data.exports.find((e) => e.export_type === type && e.status === 'completed')?.download_url;
  const [url, subtitles] = [link('audio'), link('srt')];
  if (!url || !subtitles) return null;
  const srt = await (await fetch(subtitles, { signal: AbortSignal.timeout(15_000) })).text();
  // Subtitles are blocks of a number, a time and then the words.
  const text = srt.trim().split(/\r?\n\r?\n/).map((block) => block.split(/\r?\n/).slice(2).join(' ')).join(' ').trim();
  return { url, text };
}

// ── Cowork: an agent that works on its own, with web search ─────────────────

/** Cowork agents answer on the Managed Agents API, which has its own host and header. */
async function cowork<T>(path: string, body?: unknown): Promise<T> {
  const key = process.env.SARVAM_API_KEY;
  if (!key) throw new Error('SARVAM_API_KEY is not set');
  const res = await fetch(`https://chat.sarvamclaw.sarvam.ai${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { Authorization: `Bearer ${key}`, 'X-Panja-Origin': 'managed_agents', 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`Sarvam Cowork ${path} ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return res.json();
}

/** Gives an agent a job and returns at once with "session/turn". */
export async function startAgent(agentId: string, endUserId: string, text: string): Promise<string> {
  const session = await cowork<{ id: string }>('/v1/conversations', { agentId, endUserId });
  const turn = await cowork<{ responseId: string }>('/v1/responses', {
    id: session.id, agentId, stream: false,
    message: { id: crypto.randomUUID(), role: 'user', parts: [{ type: 'text', text }] },
  });
  return `${session.id}/${turn.responseId}`;
}

interface AgentTurn {
  status: string;
  structuredOutput: unknown;
  output: { parts?: { type: string; toolName?: string; output?: { results?: { url?: string }[] } }[] }[];
}

/** The agent's answer with every page its searches returned, or null while it works. */
export async function readAgent<T>(job: string): Promise<{ answer: T; pages: Set<string> } | null> {
  const [session, turn] = job.split('/').map(encodeURIComponent);
  const path = `/v1/conversations/${session}/responses/${turn}`;
  const { status } = await cowork<{ status: string }>(`${path}/status`);
  if (status === 'in_progress' || status === 'queued') return null;
  if (status !== 'completed') throw new Error(`Cowork turn ${status}`);
  const done = await cowork<AgentTurn>(path);
  if (!done.structuredOutput) throw new Error('Cowork returned no answer');
  const pages = done.output.flatMap((m) => m.parts ?? []).flatMap((p) => p.output?.results ?? []).flatMap((r) => r.url ?? []);
  return { answer: done.structuredOutput as T, pages: new Set(pages) };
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

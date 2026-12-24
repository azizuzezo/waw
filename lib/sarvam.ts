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

// ── Decisions API (Clef): typed answers with probabilities, no text to parse ─

export type Question =
  | { type: 'noul'; instructions: string }
  | { type: 'choice'; instructions: string; criteria: Record<string, string> };

export type Answer =
  | { type: 'noul'; noul: number }
  | { type: 'choice'; choice: string; probabilities: Record<string, number> };

export async function decide(state: unknown, questions: Record<string, Question>) {
  const { answers } = await postJson<{ answers: Record<string, Answer> }>('/v2/systemone', {
    model: 'clef',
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
  };
}

// ── Token Factory (DeepSeek V4.1 Flash): structured extraction ──────────────

export async function extractJson<T>(system: string, user: string, schema: object): Promise<T> {
  const data = await postJson<{ choices: { message: { content: string | null } }[] }>('/v2/chat/completions', {
    model: 'deepseekv4.1-flash-1214',
    reasoning_effort: 'none', // about 1s instead of 8s, with the same tasks in our tests
    max_tokens: 6000,
    messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
    response_format: { type: 'json_schema', json_schema: { name: 'result', strict: true, schema } },
  });
  return JSON.parse(data.choices[0]?.message.content ?? '') as T;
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

const tableToText = (html: string) =>
  html
    .replace(/<\/t[dh]>\s*<t[dh][^>]*>/g, ' | ')
    .replace(/<\/tr>/g, '\n')
    .replace(/<[^>]+>/g, '')
    .trim();

/** The document's text once the job is done, or null while it is running. */
export async function readParse(jobId: string): Promise<string | null> {
  const path = `/doc-ai/v1/job/${encodeURIComponent(jobId)}`;
  const { status } = await call<{ status: string }>(`${path}/status`);
  if (status === 'failed' || status === 'rejected') throw new Error(`Document AI job ${status}`);
  if (status !== 'completed' && status !== 'partially_completed') return null;

  const { documents } = await call<ParseResults>(`${path}/results`);
  return documents
    .flatMap((doc) => doc.pages)
    .flatMap((page) => [...page.blocks].sort((a, b) => a.reading_order - b.reading_order))
    .filter((block) => !PAGE_FURNITURE.has(block.layout_tag))
    .map((block) => (block.layout_tag === 'table' ? tableToText(block.text) : block.text))
    .join('\n\n')
    .trim();
}

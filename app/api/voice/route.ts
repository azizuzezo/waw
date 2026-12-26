import { takeQuota } from '@/lib/ai/guard';
import { understand } from '@/lib/ai/hear';
import { isSpoken } from '@/lib/ai/languages';
import { speak, translate } from '@/lib/ai/sarvam';
import { fail, memberOf } from '@/lib/api/http';
import { runAssistant } from '@/lib/assistant/run';
import { isTimezone } from '@/lib/notify/settings';

export const maxDuration = 60;

const SCRIPTS: [RegExp, string][] = [
  [/\p{Script=Devanagari}/u, 'hi-IN'], [/\p{Script=Bengali}/u, 'bn-IN'], [/\p{Script=Tamil}/u, 'ta-IN'], [/\p{Script=Telugu}/u, 'te-IN'],
  [/\p{Script=Gujarati}/u, 'gu-IN'], [/\p{Script=Kannada}/u, 'kn-IN'], [/\p{Script=Malayalam}/u, 'ml-IN'], [/\p{Script=Gurmukhi}/u, 'pa-IN'], [/\p{Script=Oriya}/u, 'od-IN'],
];

/** The voice for an answer goes by the script it is written in. A script without a voice is heard in Hindi. */
async function voiceFor(text: string, heard: string | null): Promise<{ text: string; language: string }> {
  const script = SCRIPTS.find(([pattern]) => pattern.test(text))?.[1];
  if (script === 'hi-IN' && heard === 'mr-IN') return { text, language: 'mr-IN' };
  if (script) return { text, language: script };
  if (/\p{Script=Latin}/u.test(text)) return { text, language: 'en-IN' };
  return isSpoken(heard) ? { text, language: heard } : { text: await translate(text, 'hi-IN'), language: 'hi-IN' };
}

/** Sentences of a useful length, so the first one can be heard while the rest is made. */
function sentences(text: string): string[] {
  const plain = text.replace(/\*\*([^*]+)\*\*/g, '$1').replace(/^\s*[-*•]\s+/gm, '').replace(/#(\d+)/g, '$1');
  const out: string[] = [];
  for (const part of plain.match(/[^.!?।\n]+(?:[.!?।]+(?=\s|$)|\n|$)|[.!?।]/g) ?? [plain]) {
    if (out.length && out[out.length - 1].length < 40) out[out.length - 1] += part;
    else out.push(part);
  }
  return out.map((s) => s.trim()).filter((s) => /[\p{L}\p{N}]/u.test(s));
}

/**
 * One turn of a spoken conversation. Form: audio, workspaceId, timezone.
 * Answers with a line of JSON per step, so the page never waits in silence:
 * { said }, { answer }, one { audio } per sentence, then { done } or { error }.
 */
export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  const member = await memberOf(form?.get('workspaceId'));
  if (member.error) return member.error;
  const { user, workspaceId } = member;
  const [audio, timezone] = [form?.get('audio'), form?.get('timezone')];
  if (!isTimezone(timezone)) return fail('bad_request', 400);
  if (!(audio instanceof File) || !audio.type.startsWith('audio/') || audio.size === 0 || audio.size > 4 * 1024 * 1024) return fail('bad_audio', 400);
  if (!(await takeQuota(user.id))) return fail('daily_limit', 429);

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const encoder = new TextEncoder();
      let open = true;
      const send = (line: object) => { if (open) try { controller.enqueue(encoder.encode(`${JSON.stringify(line)}\n`)); } catch { open = false; } };
      try {
        const heard = await understand(audio, user.id);
        send({ said: heard.text });
        if (heard.text) {
          const answer = await runAssistant({ userId: user.id, workspaceId, timezone, text: heard.text, source: 'app', spoken: true });
          send({ answer });
          const voice = await voiceFor(answer.content, heard.language);
          // Made side by side, sent in order.
          const clips = sentences(voice.text).map((s) => speak(s, voice.language));
          clips.forEach((clip) => clip.catch(() => {}));
          for (const clip of clips) send({ audio: await clip });
        }
        send({ done: true });
      } catch (error) {
        console.error('[voice]', error);
        send({ error: 'voice_failed' });
      }
      open = false;
      try { controller.close(); } catch { /* the person left */ }
    },
  });
  return new Response(stream, { headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' } });
}

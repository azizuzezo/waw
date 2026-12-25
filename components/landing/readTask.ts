export interface ReadTask { title: string; /** Hour of the day, 15.5 is 15:30. */ at?: number; day?: string }

const DAY = /\b(?:on |by |before )?(today|tonight|tomorrow|(?:mon|tues|wednes|thurs|fri|satur|sun)day)\b/i;
const TIME = /\b(?:at |by )?(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)\b|\b(?:at |by )?(\d{1,2})[:.](\d{2})\b|\bat (\d{1,2})\b/i;

export const hour = (at: number) => `${String(Math.floor(at)).padStart(2, '0')}:${String(Math.round((at % 1) * 60)).padStart(2, '0')}`;

/** A few plain patterns, enough for the preview on the landing page. The app itself uses a language model. */
export function readTask(text: string): ReadTask | null {
  let rest = text.trim();
  let at: number | undefined;
  let day: string | undefined;

  const time = rest.match(TIME);
  if (time) {
    let h = Number(time[1] ?? time[4] ?? time[6]);
    const m = Number(time[2] ?? time[5] ?? 0);
    const half = time[3]?.toLowerCase();
    if (half === 'pm' && h < 12) h += 12;
    if (half === 'am' && h === 12) h = 0;
    if (h < 24 && m < 60) {
      at = h + m / 60;
      rest = rest.replace(time[0], ' ');
    }
  }
  const when = rest.match(DAY);
  if (when) {
    const word = when[1].toLowerCase();
    if (word === 'tonight') at ??= 19;
    else if (word !== 'today') day = word === 'tomorrow' ? word : word[0].toUpperCase() + word.slice(1);
    rest = rest.replace(when[0], ' ');
  }
  rest = rest.replace(/^\s*(please |remind me (to|about) |i (need|have) to |don'?t forget to )/i, '').replace(/\s+/g, ' ').replace(/^[\s,.]+|[\s,.]+$/g, '');
  if (!rest) return null;
  return { title: rest[0].toUpperCase() + rest.slice(1), at, day };
}

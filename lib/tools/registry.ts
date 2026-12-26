import { SPOKEN, WRITTEN_ONLY } from '@/lib/ai/languages';

/** The assistant's ready-made tools. Prompts live in ./prompts (server only). */
export const TOOL_CATEGORIES = [
  { id: 'plan', tone: 'blue', name: 'Plan and start', hint: 'Turn a vague thing into a first step' },
  { id: 'write', tone: 'sun', name: 'Write', hint: 'Messages, replies and translations' },
  { id: 'understand', tone: 'mint', name: 'Understand', hint: 'Make long or hard text short and clear' },
  { id: 'decide', tone: 'coral', name: 'Decide and check', hint: 'Compare options, spot scams' },
  { id: 'home', tone: 'fog', name: 'Home and study', hint: 'Meals, trips and exams' },
  { id: 'business', tone: 'ink', name: 'Small business', hint: 'Sell, follow up and get paid' },
] as const;

export type ToolCategory = (typeof TOOL_CATEGORIES)[number]['id'];

export interface ToolField {
  id: string;
  label: string;
  kind: 'text' | 'long' | 'choice' | 'date';
  placeholder?: string;
  options?: string[];
  optional?: boolean;
}

export interface Tool {
  id: string;
  category: ToolCategory;
  name: string;
  /** What it does, in one line, as the person would say it. */
  description: string;
  fields: ToolField[];
  /** text: something to copy. list: steps that can become tasks. choice and scam: a verdict with odds. */
  output: 'text' | 'list' | 'choice' | 'scam' | 'ranking';
  action: string;
}

const long = (id: string, label: string, placeholder: string, optional = false): ToolField =>
  ({ id, label, kind: 'long', placeholder, optional });
const short = (id: string, label: string, placeholder: string, optional = false): ToolField =>
  ({ id, label, kind: 'text', placeholder, optional });
const choice = (id: string, label: string, options: string[]): ToolField => ({ id, label, kind: 'choice', options });

export const TOOLS: Tool[] = [
  // Plan and start
  {
    id: 'unstuck', category: 'plan', name: 'Get unstuck', output: 'list', action: 'Find my first step',
    description: 'Three tiny steps for the thing you keep putting off. The first takes five minutes.',
    fields: [
      long('task', 'What are you putting off?', 'Filing my tax return'),
      choice('why', 'What is in the way?', ["Don't know where to start", 'It feels too big', 'It is boring', 'I am worried it will go badly', 'I have no time']),
    ],
  },
  {
    id: 'breakdown', category: 'plan', name: 'Break it down', output: 'list', action: 'Break it down',
    description: 'A big job split into tasks you can finish in one sitting, with dates.',
    fields: [
      long('goal', 'What needs to get done?', 'Move to a new apartment'),
      { id: 'deadline', label: 'Finish by', kind: 'date', optional: true },
      short('time', 'Time you have', 'Evenings and Saturday', true),
    ],
  },
  {
    id: 'first', category: 'plan', name: 'What should I do first?', output: 'ranking', action: 'Rank my open tasks',
    description: 'Ranks your open tasks by what hurts most if it waits.',
    fields: [],
  },
  {
    id: 'schedule', category: 'plan', name: 'Plan my day', output: 'text', action: 'Plan my day',
    description: 'A realistic hour-by-hour plan from your tasks and calendar.',
    fields: [short('hours', 'Hours you can work', '9 to 5, lunch at 12'), short('energy', 'Anything else?', 'Tired in the afternoon', true)],
  },
  // Write
  {
    id: 'reply', category: 'write', name: 'Reply to a message', output: 'text', action: 'Write the reply',
    description: 'Paste what they sent and say what you want to answer.',
    fields: [
      long('message', 'Their message', 'Paste the email or chat'),
      short('intent', 'What do you want to say?', 'Yes, but only after Tuesday'),
      choice('tone', 'Tone', ['Friendly', 'Formal', 'Firm but polite', 'Apologetic']),
    ],
  },
  {
    id: 'message', category: 'write', name: 'Write a message', output: 'text', action: 'Write it',
    description: 'An email or chat from a few rough notes.',
    fields: [
      long('notes', 'What is it about?', 'Tell my landlord the kitchen tap leaks, ask for a repair this week'),
      choice('format', 'Send as', ['WhatsApp or chat', 'Email', 'Letter']),
      choice('tone', 'Tone', ['Friendly', 'Formal', 'Firm but polite', 'Apologetic']),
    ],
  },
  {
    id: 'rewrite', category: 'write', name: 'Make it better', output: 'text', action: 'Rewrite',
    description: 'Fixes grammar and makes your own text clearer without changing what it says.',
    fields: [
      long('text', 'Your text', 'Paste what you wrote'),
      choice('goal', 'Make it', ['Clearer', 'Shorter', 'Friendlier', 'More formal', 'Only fix mistakes']),
    ],
  },
  {
    id: 'translate', category: 'write', name: 'Translate', output: 'text', action: 'Translate',
    description: 'Into 22 Indian languages, English and more, with names, numbers and tone kept.',
    fields: [
      long('text', 'Text', 'Paste the text'),
      choice('language', 'Into', [...[...SPOKEN, ...WRITTEN_ONLY].map((l) => l.name), 'Indonesian', 'Malay', 'Arabic', 'Mandarin Chinese', 'Japanese', 'Spanish', 'French']),
    ],
  },
  // Understand
  {
    id: 'summary', category: 'understand', name: 'Summarize', output: 'text', action: 'Summarize',
    description: 'The points that matter, and anything you have to do about them.',
    fields: [long('text', 'Text', 'Paste an article, a long chat or meeting notes')],
  },
  {
    id: 'explain', category: 'understand', name: 'Explain simply', output: 'text', action: 'Explain it',
    description: 'A letter, bill, form or lesson in plain words, with what it means for you.',
    fields: [
      long('text', 'What is confusing?', 'Paste the letter, terms or topic'),
      choice('level', 'Explain it to', ['An adult who is new to this', 'A 12-year-old', 'Someone who knows the basics']),
    ],
  },
  // Decide and check
  {
    id: 'choose', category: 'decide', name: 'Help me choose', output: 'choice', action: 'Compare them',
    description: 'Weighs your options against what matters to you and shows how close it is.',
    fields: [
      short('question', 'What are you deciding?', 'Which laptop should I buy for college?'),
      long('options', 'Options, one per line', 'Used ThinkPad, 5 million\nNew Chromebook, 4 million'),
      long('matters', 'What matters to you?', 'Has to last four years and run Excel'),
    ],
  },
  {
    id: 'scam', category: 'decide', name: 'Is this a scam?', output: 'scam', action: 'Check it',
    description: 'Checks a message, offer or link text for the usual tricks and says what to do.',
    fields: [
      long('message', 'The message', 'Your parcel is on hold. Pay the 15,000 fee within 2 hours at...'),
      short('sender', 'Who sent it?', 'Unknown number, says it is the courier', true),
    ],
  },
  // Home and study
  {
    id: 'meals', category: 'home', name: 'Meals and shopping list', output: 'text', action: 'Plan the meals',
    description: 'A few days of meals and one shopping list for all of them.',
    fields: [
      short('days', 'How many days and people?', '3 days, 2 adults and a toddler'),
      short('have', 'What do you already have?', 'Rice, eggs, tempeh', true),
      short('limits', 'Budget, allergies or dislikes', 'No peanuts, keep it cheap', true),
    ],
  },
  {
    id: 'trip', category: 'home', name: 'Trip checklist', output: 'list', action: 'Make the checklist',
    description: 'What to book, bring and sort out before you leave, with dates.',
    fields: [
      short('where', 'Where to, and for how long?', 'Yogyakarta, 3 nights, by train'),
      { id: 'date', label: 'Leaving on', kind: 'date', optional: true },
      short('who', 'Who is going?', 'Me and my parents', true),
    ],
  },
  {
    id: 'study', category: 'home', name: 'Study plan', output: 'list', action: 'Plan my study',
    description: 'Short sessions up to the exam, hardest topics first, with time to review.',
    fields: [
      long('topics', 'Subject and topics', 'Biology: cells, genetics, ecology. I am weak at genetics.'),
      { id: 'exam', label: 'Exam date', kind: 'date' },
      short('time', 'Time per day', '45 minutes', true),
    ],
  },
  // Small business
  {
    id: 'invoice', category: 'business', name: 'Payment reminder', output: 'text', action: 'Write the reminder',
    description: 'A polite nudge for someone who owes you, firmer if it is not the first.',
    fields: [
      short('who', 'Who owes you, and how much?', 'Bu Rina, Rp 750,000 for catering'),
      short('due', 'When was it due?', 'Last Friday'),
      choice('stage', 'This is the', ['First reminder', 'Second reminder', 'Last reminder']),
    ],
  },
  {
    id: 'caption', category: 'business', name: 'Product post', output: 'text', action: 'Write the post',
    description: 'Three captions for one product, from facts you give. No made-up claims.',
    fields: [
      long('product', 'Product facts', 'Hand-poured soy candle, 40 hours, Rp 85,000, ships from Bandung'),
      choice('place', 'Where will you post it?', ['Instagram', 'WhatsApp status', 'Marketplace listing', 'TikTok']),
    ],
  },
  {
    id: 'complaint', category: 'business', name: 'Answer a complaint', output: 'text', action: 'Write the answer',
    description: 'A calm answer to an unhappy customer, with the fix you can offer.',
    fields: [
      long('complaint', 'What did they say?', 'Paste the complaint or review'),
      short('fix', 'What can you offer?', 'Send a replacement tomorrow'),
    ],
  },
];

export const findTool = (id: string) => TOOLS.find((t) => t.id === id);

export interface ListItem { title: string; detail: string | null; due_date: string | null }

export type ToolResult =
  | { type: 'text'; text: string }
  | { type: 'list'; intro: string; items: ListItem[] }
  | { type: 'choice'; options: { name: string; share: number }[]; reason: string }
  | { type: 'scam'; probability: number; verdict: 'likely' | 'unsure' | 'unlikely'; signs: string[]; advice: string }
  | { type: 'ranking'; tasks: { number: number; title: string; due: string | null; reason: string }[] };

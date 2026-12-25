export const DOCUMENT_CATEGORIES = {
  bill: { name: 'Bill', plural: 'Bills', about: 'An invoice or bill that still has to be paid' },
  receipt: { name: 'Receipt', plural: 'Receipts', about: 'Proof of something already paid, such as a shop receipt or transfer slip' },
  contract: { name: 'Contract', plural: 'Contracts', about: 'A contract, lease, agreement or terms' },
  identity: { name: 'ID', plural: 'IDs and permits', about: 'An ID card, passport, licence, certificate or permit' },
  insurance: { name: 'Insurance', plural: 'Insurance', about: 'An insurance policy, claim or warranty' },
  health: { name: 'Health', plural: 'Health', about: 'A prescription, lab result or medical letter' },
  school: { name: 'School', plural: 'School', about: 'School or course letters, schedules, grades and material' },
  travel: { name: 'Travel', plural: 'Travel', about: 'A ticket, booking, visa or itinerary' },
  note: { name: 'Note', plural: 'Notes', about: 'Handwritten notes, a whiteboard, a list or a letter between people' },
  other: { name: 'Other', plural: 'Other', about: 'Anything else' },
} as const;

export type DocumentCategory = keyof typeof DOCUMENT_CATEGORIES;

export const SPEND_CATEGORIES = {
  food: 'Food and groceries', transport: 'Transport', home: 'Home and utilities', health: 'Health',
  shopping: 'Shopping', school: 'School', fun: 'Fun', business: 'Business', other: 'Other',
} as const;

export interface DocumentDate { label: string; date: string; remind_days_before: number }

/** The columns lists need. The text itself is loaded with one document. */
export interface DocumentRow {
  id: string;
  created_by: string;
  shared: boolean;
  status: 'reading' | 'ready' | 'failed';
  title: string;
  category: DocumentCategory;
  summary: string | null;
  facts: { label: string; value: string }[];
  dates: DocumentDate[];
  tables: string[][][];
  amount: number | null;
  currency: string | null;
  spent_on: string | null;
  spend_category: keyof typeof SPEND_CATEGORIES | null;
  file_name: string;
  mime_type: string | null;
  cancelled_at: string | null;
  created_at: string;
}

export const DOCUMENT_COLUMNS =
  'id,created_by,shared,status,title,category,summary,facts,dates,tables,amount,currency,spent_on,spend_category,file_name,mime_type,cancelled_at,created_at';

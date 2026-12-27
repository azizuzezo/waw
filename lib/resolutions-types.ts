import type { Habit } from '@/lib/habits';

/** A New Year resolution with its habits and next weekly check-in. Shared by the page and the server. */
export interface Resolution {
  id: string;
  title: string;
  why: string | null;
  intro: string | null;
  first_step: string | null;
  check_in_question: string | null;
  check_in_day: number;
  check_in_time: string;
  started_on: string;
  archived_at: string | null;
  habits: Habit[];
  /** Next weekly check-in, as a local "YYYY-MM-DDTHH:MM", or null when archived. */
  check_in_at: string | null;
}

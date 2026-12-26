export interface LegworkResult {
  summary: string;
  needs: string[];
  steps: string[];
  cost: string | null;
  time: string | null;
  message: string | null;
  sources: { title: string; url: string }[];
}

/** What tasks.legwork holds. */
export type Legwork =
  | { status: 'working'; job: string; by: string; startedAt: string }
  | { status: 'ready'; result: LegworkResult; finishedAt: string };

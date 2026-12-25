/** Spending months that may begin on another day than the 1st. Months are "YYYY-MM", named by the month they begin in. */

export interface Budget { category: string; currency: string; amount: number }

export const shiftMonth = (month: string, by: number) => {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7);
};

/** The spending month a day belongs to. */
export const monthOf = (day: string, startDay: number) =>
  (Number(day.slice(8, 10)) >= startDay ? day.slice(0, 7) : shiftMonth(day.slice(0, 7), -1));

/** First and last day of a spending month. */
export function monthRange(month: string, startDay: number) {
  const from = `${month}-${String(startDay).padStart(2, '0')}`;
  const next = Date.parse(`${shiftMonth(month, 1)}-${String(startDay).padStart(2, '0')}T00:00:00Z`);
  return { from, to: new Date(next - 864e5).toISOString().slice(0, 10) };
}

/** Date helpers shared by the server and the browser. All dates are local "YYYY-MM-DD". */
const pad = (n: number) => String(n).padStart(2, "0");
export const toISO = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayISO = () => toISO(new Date());
export const addDays = (iso: string, n: number) => {
  const d = new Date(iso + "T00:00:00");
  d.setDate(d.getDate() + n);
  return toISO(d);
};
export const daysBetween = (a: string, b: string) =>
  Math.round((new Date(b + "T00:00:00").getTime() - new Date(a + "T00:00:00").getTime()) / 86_400_000);
export const monthKey = (iso: string) => iso.slice(0, 7);
export const addMonths = (key: string, n: number) => {
  const [y, m] = key.split("-").map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
};
/** Last `n` month keys ending with the month of `today`, oldest first. */
export const lastMonths = (n: number, today = todayISO()) =>
  Array.from({ length: n }, (_, i) => addMonths(monthKey(today), i - n + 1));
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const monthLabel = (key: string, withYear = false) => {
  const [y, m] = key.split("-");
  return withYear ? `${MONTHS[+m - 1]} ${y.slice(2)}` : MONTHS[+m - 1];
};
export const fmtDate = (iso: string | null | undefined) => {
  if (!iso) return "—";
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${+d} ${MONTHS[+m - 1]} ${y}`;
};
export const fmtDateShort = (iso: string | null | undefined) => {
  if (!iso) return "—";
  const [, m, d] = iso.slice(0, 10).split("-");
  return `${+d} ${MONTHS[+m - 1]}`;
};
export const relativeDays = (iso: string, today = todayISO()) => {
  const d = daysBetween(today, iso.slice(0, 10));
  if (d === 0) return "today";
  if (d === 1) return "tomorrow";
  if (d === -1) return "yesterday";
  return d > 0 ? `in ${d} days` : `${-d} days ago`;
};

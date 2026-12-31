/** Days are texts like "2027-03-15", so no time zone can move them. */
const two = (value: number) => String(value).padStart(2, "0");
export const dayOf = (date: Date) => `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
export function addDays(day: string, count: number) { const date = new Date(`${day}T12:00:00`); date.setDate(date.getDate() + count); return dayOf(date); }

const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** The Monday of the week. */
export function monday(day: string) { return addDays(day, -((new Date(`${day}T12:00:00`).getDay() + 6) % 7)); }
export const weekOf = (day: string) => Array.from({ length: 7 }, (_, index) => addDays(monday(day), index));
export const shortDay = (day: string) => `${weekday(day).slice(0, 3)} ${Number(day.slice(8))}`;
export const weekday = (day: string) => weekdays[new Date(`${day}T12:00:00`).getDay()]!;
export const longDay = (day: string) => `${Number(day.slice(8))} ${months[Number(day.slice(5, 7)) - 1]}`;
export const dayName = (day: string, today: string) => day === today ? "Today" : day === addDays(today, 1) ? "Tomorrow" : day === addDays(today, -1) ? "Yesterday" : `${weekday(day)}, ${longDay(day)}`;
export const clock = (time: string | null) => time?.slice(0, 5) ?? "–";
export function moment(at: string, today: string) { const date = new Date(at); const day = dayOf(date); return `${day === today ? "" : `${dayName(day, today)}, `}${two(date.getHours())}:${two(date.getMinutes())}`; }
export function duration(from: string, to: string) {
  const minutes = Math.max(0, Math.floor((new Date(to).getTime() - new Date(from).getTime()) / 60_000));
  if (minutes === 0) return "less than a minute";
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ""}`;
}
/** "8", "830" and "8.30" are all half past eight or eight o'clock. Null when it is no time. */
export function readTime(text: string) {
  const found = /^\s*(\d{1,2})[:.]?(\d{2})?\s*$/.exec(text);
  if (!found || Number(found[1]) > 23 || Number(found[2] ?? 0) > 59) return null;
  return `${two(Number(found[1]))}:${found[2] ?? "00"}`;
}
/** A month later, and never in the month after that: from the 31st of January to the 28th of February. */
export function addMonths(day: string, count: number) {
  const [year, month, date] = day.split("-").map(Number) as [number, number, number];
  const last = new Date(year, month - 1 + count + 1, 0);
  return `${last.getFullYear()}-${two(last.getMonth() + 1)}-${two(Math.min(date, last.getDate()))}`;
}
/** "31.1.2027" or "2027-01-31". Null when there is no such day. */
export function readDay(text: string) {
  const found = /^\s*(\d{4})-(\d{1,2})-(\d{1,2})\s*$/.exec(text)?.slice(1) ?? /^\s*(\d{1,2})[./](\d{1,2})[./](\d{4})\s*$/.exec(text)?.slice(1).toReversed();
  if (!found) return null;
  const day = `${found[0]}-${two(Number(found[1]))}-${two(Number(found[2]))}`;
  const date = new Date(`${day}T12:00:00`);
  return !Number.isNaN(date.getTime()) && dayOf(date) === day ? day : null;
}
/** "5 min ago", for things of today. */
export function ago(at: string, now: Date) { const minutes = Math.max(0, Math.floor((now.getTime() - new Date(at).getTime()) / 60_000)); return minutes < 1 ? "just now" : minutes < 60 ? `${minutes} min ago` : moment(at, dayOf(now)); }

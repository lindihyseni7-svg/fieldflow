import { addMonths, dayOf } from "./days";
import type { Asset, Job, Member } from "./types";

export const isOver = ({ status }: Job) => status === "Done" || status === "Cancelled";
export const minutesOf = (job: Job) => job.startedAt && job.doneAt ? Math.max(0, Math.round((new Date(job.doneAt).getTime() - new Date(job.startedAt).getTime()) / 60_000)) : 0;
export const costOf = (job: Job) => job.materials.reduce((sum, { amount, price }) => sum + amount * price, 0);
export const money = (value: number) => `${value.toFixed(2)} €`;
export const hoursText = (minutes: number) => minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ""}`;

export type Customer = { key: string; name: string; address: string; phone: string | null; latitude: number | null; longitude: number | null; jobs: Job[]; stars: number | null };
/** Nobody has to keep a list of customers: it comes from the jobs. The newest job knows the address best. */
export function customersOf(jobs: Job[]): Customer[] {
  const groups = Map.groupBy(jobs, ({ customer }) => customer.trim().toLowerCase());
  return [...groups].map(([key, all]) => {
    const sorted = all.toSorted((a, b) => b.plannedFor.localeCompare(a.plannedFor) || b.number - a.number);
    const newest = sorted[0]!;
    const rated = sorted.flatMap(({ stars }) => stars ?? []);
    return { key, name: newest.customer.trim(), address: newest.address, phone: sorted.find(({ phone }) => phone)?.phone ?? null, latitude: newest.latitude, longitude: newest.longitude, jobs: sorted, stars: rated.length ? rated.reduce((sum, one) => sum + one, 0) / rated.length : null };
  }).sort((a, b) => a.name.localeCompare(b.name));
}

/** The minutes of work for each day of a week. */
export const hoursOf = (jobs: Job[], memberId: string, week: string[]) =>
  week.map((day) => jobs.reduce((sum, job) => sum + (job.memberId === memberId && job.startedAt && dayOf(new Date(job.startedAt)) === day ? minutesOf(job) : 0), 0));

/** Minutes since midnight. */
export const minuteOf = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
export const overlaps = (a: Job, b: Job) => a.id !== b.id && a.plannedFor === b.plannedFor && a.plannedTime !== null && b.plannedTime !== null && minuteOf(a.plannedTime) < minuteOf(b.plannedTime) + b.minutes && minuteOf(b.plannedTime) < minuteOf(a.plannedTime) + a.minutes;
/** The ids of open jobs that one person would have to do at the same time. */
export function conflicts(jobs: Job[]) {
  const open = jobs.filter((job) => job.memberId && job.plannedTime && !isOver(job));
  return new Set(open.filter((job) => open.some((other) => other.memberId === job.memberId && overlaps(job, other))).map(({ id }) => id));
}

/** The day when a device needs its next service, counted from the last one or from the day when it was built in. */
export function nextService(asset: Asset, jobs: Job[]) {
  const last = jobs.flatMap((job) => job.assetId === asset.id && job.doneAt && job.status === "Done" ? dayOf(new Date(job.doneAt)) : []).sort().at(-1) ?? asset.installedOn;
  return asset.everyMonths && last ? addMonths(last, asset.everyMonths) : null;
}

/** A quarter of an hour after the planned time, and nobody is there. */
export const isLate = (job: Job, now: Date) => job.status === "Open" && !job.arrivedAt && (job.plannedFor < dayOf(now) || job.plannedTime !== null && new Date(`${job.plannedFor}T${job.plannedTime}`).getTime() + 15 * 60_000 < now.getTime());

/** What people should look at now, the most urgent first. */
export function attention(jobs: Job[], now: Date) {
  const today = dayOf(now);
  const same = conflicts(jobs);
  const why = (job: Job) => job.isRequest ? "New request from a customer" : job.waitsFor === "Customer" ? "Waits for the customer" : job.waitsFor === "Parts" ? "Waits for parts" : job.status !== "Open" ? null
    : job.plannedFor < today ? "Not done in time" : !job.memberId ? "Nobody has this job yet" : isLate(job, now) ? "Should be there by now" : same.has(job.id) ? "Another job at the same time" : null;
  const order = ["New request from a customer", "Not done in time", "Should be there by now", "Nobody has this job yet", "Another job at the same time", "Waits for the customer", "Waits for parts"];
  return jobs.flatMap((job) => { const reason = isOver(job) ? null : why(job); return reason ? [{ job, why: reason }] : []; }).sort((a, b) => Number(b.job.isUrgent) - Number(a.job.isUrgent) || order.indexOf(a.why) - order.indexOf(b.why));
}

const cell = (value: string | number | null) => {
  // A spreadsheet runs texts that start like this as a formula.
  const text = String(value ?? "").replace(/^(?=[=+\-@\t\r])/, "'");
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
};
export function jobsAsCsv(jobs: Job[], members: Member[]) {
  const rows = jobs.map((job) => [job.number, job.plannedFor, job.plannedTime?.slice(0, 5) ?? "", job.title, job.customer, job.address, members.find(({ id }) => id === job.memberId)?.name ?? "", job.status, job.status === "Done" ? minutesOf(job) : "", costOf(job).toFixed(2), job.stars]);
  return [["Number", "Day", "Time", "Job", "Customer", "Address", "Worker", "Status", "Minutes", "Material in euro", "Stars"], ...rows].map((row) => row.map(cell).join(",")).join("\r\n");
}

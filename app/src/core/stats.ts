import { dayOf } from "./days";
import { minutesOf } from "./insight";
import type { Job } from "./types";

const average = (values: number[]) => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
const between = (from: string, to: string) => (new Date(to).getTime() - new Date(from).getTime()) / 60_000;

/** The numbers for the jobs that ended between two days. Where nothing can be counted there is null, never a zero that looks bad. */
export function statsOf(jobs: Job[], from: string, to: string) {
  const done = jobs.filter((job) => { if (job.status !== "Done" || !job.doneAt) return false; const day = dayOf(new Date(job.doneAt)); return day >= from && day <= to; });
  const come = done.flatMap((job) => { const there = job.arrivedAt ?? job.startedAt; return job.plannedTime && there ? [between(`${job.plannedFor}T${job.plannedTime}`, there)] : []; });
  return {
    jobs: done, done: done.length,
    minutes: average(done.map(minutesOf)),
    /** At most 15 minutes after the planned time. */
    onTime: average(come.map((late) => late <= 15 ? 1 : 0)),
    /** Nobody had to open the job again. */
    once: average(done.map(({ events }) => events.some(({ kind }) => kind === "Reopened") ? 0 : 1)),
    travel: average(done.flatMap(({ leftAt, arrivedAt }) => leftAt && arrivedAt ? [Math.max(0, between(leftAt, arrivedAt))] : [])),
    stars: average(done.flatMap(({ stars }) => stars ?? [])),
  };
}

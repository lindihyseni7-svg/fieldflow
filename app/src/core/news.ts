import type { Job, JobEvent, Me } from "./types";

const forOffice = new Set(["Requested", "Message", "Arrived", "Finished", "Waiting", "Rated"]);
const forWorker = new Set(["Changed", "Message", "Cancelled", "Reopened"]);
export type News = { job: Job; event: JobEvent };
/** What the others did and this person should know, the newest first. */
export function newsOf(jobs: Job[], { name, role }: Pick<Me, "name" | "role">): News[] {
  return jobs.flatMap((job) => job.events.filter((event) => event.by !== name && !event.waits && (role === "Manager" ? forOffice.has(event.kind) : forWorker.has(event.kind) || event.kind === "Assigned" && event.text === name)).map((event) => ({ job, event })))
    .sort((a, b) => b.event.at.localeCompare(a.event.at)).slice(0, 60);
}

/** What happened, after the name of the person. */
export function wordsFor({ kind, text }: JobEvent) {
  return ({
    Created: "wrote the job", Changed: "changed the job", Assigned: `gave the job to ${text}`, Accepted: "accepted the job", Left: "is on the way", Arrived: "arrived", Started: "started to work", Note: `wrote: “${text}”`, Photo: "added a photo",
    Waiting: text === "Customer" ? "waits for the customer" : "waits for parts", GoesOn: "goes on with the work", Finished: "finished the job", Cancelled: "cancelled the job", Reopened: "opened the job again", Rated: `gave ${text} of 5 stars`, Requested: "asked for a visit", Message: `wrote to you: “${text}”`, Answer: `answered: “${text}”`,
  } satisfies Record<JobEvent["kind"], string>)[kind];
}

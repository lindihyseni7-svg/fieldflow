import type { Job } from "./types";

export type State = "Request" | "New" | "Assigned" | "Accepted" | "On the way" | "Arrived" | "Working" | "Waits for parts" | "Waits for the customer" | "Done" | "Cancelled";
/** One word for where a job stands. It comes from what happened, so nobody has to keep it up to date. */
export function stateOf(job: Pick<Job, "status" | "isRequest" | "memberId" | "acceptedAt" | "leftAt" | "arrivedAt" | "waitsFor">): State {
  if (job.status === "Done" || job.status === "Cancelled") return job.status;
  if (job.isRequest) return "Request";
  if (job.waitsFor) return job.waitsFor === "Parts" ? "Waits for parts" : "Waits for the customer";
  if (job.status === "Started") return "Working";
  return job.arrivedAt ? "Arrived" : job.leftAt ? "On the way" : !job.memberId ? "New" : job.acceptedAt ? "Accepted" : "Assigned";
}

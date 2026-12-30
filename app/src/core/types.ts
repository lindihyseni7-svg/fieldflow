export type Role = "Manager" | "Worker";
export type Status = "Open" | "Started" | "Done" | "Cancelled";
export type EventKind = "Created" | "Changed" | "Started" | "Note" | "Photo" | "Finished" | "Cancelled" | "Reopened";
export type CheckItem = { id: string; text: string; done: boolean };
export type JobEvent = { id: string; by: string; kind: EventKind; at: string; text: string | null; latitude: number | null; longitude: number | null; waits?: boolean };
export type JobPhoto = { id: string; url: string; waits?: boolean };
export type Job = {
  id: string; number: number; memberId: string | null; status: Status; title: string; customer: string; address: string; phone: string | null; details: string | null; plannedFor: string; plannedTime: string | null; checklist: CheckItem[];
  startedAt: string | null; doneAt: string | null; summary: string | null; signedBy: string | null; signature: string | null; report: string | null; events: JobEvent[]; photos: JobPhoto[];
};
export type Member = { id: string; name: string; role: Role };
export type Me = { id: string; name: string; email: string; role: Role; team: string; code: string | null; isDemo: boolean };

export type ActionKind = "Start" | "Note" | "Check" | "Photo" | "Finish";
export type Action = { id: string; jobId: string; kind: ActionKind; at: string; text?: string; itemId?: string; done?: boolean; photoId?: string; latitude?: number; longitude?: number; signedBy?: string; signature?: string };
export type SyncAnswer = { version: number; jobs: Job[]; gone: string[]; refused: { id: string; reason: string }[]; members: Member[] };
export type Refused = { action: Action; job: string; reason: string };
/** Everything that a phone remembers. */
export type Memory = { version: number; jobs: Record<string, Job>; members: Member[]; waiting: Action[]; refused: Refused[] };

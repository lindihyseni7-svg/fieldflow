export type Role = "Manager" | "Worker";
export type Status = "Open" | "Started" | "Done" | "Cancelled";
export type JobType = "Water" | "Heating" | "Electric" | "Other";
export type EventKind = "Created" | "Changed" | "Left" | "Rated" | "Started" | "Note" | "Photo" | "Finished" | "Cancelled" | "Reopened" | "Assigned" | "Accepted" | "Arrived" | "Waiting" | "GoesOn" | "Requested" | "Message" | "Answer";
export type CheckItem = { id: string; text: string; done: boolean };
export type Material = { id: string; name: string; amount: number; price: number };
export type JobEvent = { id: string; by: string; kind: EventKind; at: string; text: string | null; latitude: number | null; longitude: number | null; waits?: boolean };
export type JobPhoto = { id: string; url: string; waits?: boolean };
export type Job = {
  id: string; number: number; memberId: string | null; status: Status; type: JobType; isUrgent: boolean; isRequest: boolean; minutes: number; needs: string[]; assetId: string | null; title: string; customer: string; address: string; latitude: number | null; longitude: number | null; phone: string | null; details: string | null; plannedFor: string; plannedTime: string | null; checklist: CheckItem[]; materials: Material[];
  acceptedAt: string | null; leftAt: string | null; arrivedAt: string | null; waitsFor: "Parts" | "Customer" | null; startedAt: string | null; doneAt: string | null; summary: string | null; signedBy: string | null; signature: string | null; page: string; stars: number | null; opinion: string | null; events: JobEvent[]; photos: JobPhoto[];
};
export type Member = { id: string; name: string; role: Role; skills: JobType[]; tools: string[]; awayUntil: string | null; latitude: number | null; longitude: number | null; seenAt: string | null };
export type Asset = { id: string; type: JobType; name: string; customer: string; address: string; serial: string | null; installedOn: string | null; warrantyUntil: string | null; everyMonths: number | null; notes: string | null };
export type Me = { id: string; name: string; email: string; role: Role; team: string; code: string | null; requestPage: string | null; isDemo: boolean };

export type ActionKind = "Accept" | "Arrive" | "Wait" | "Answer" | "Leave" | "Material" | "Start" | "Note" | "Check" | "Photo" | "Finish";
export type Action = { id: string; jobId: string; kind: ActionKind; at: string; text?: string; itemId?: string; done?: boolean; photoId?: string; latitude?: number; longitude?: number; signedBy?: string; signature?: string; amount?: number; price?: number };
export type SyncAnswer = { version: number; jobs: Job[]; gone: string[]; refused: { id: string; reason: string }[]; members: Member[]; assets: Asset[] };
export type Refused = { action: Action; job: string; reason: string };
/** Everything that a phone remembers. */
export type Memory = { version: number; jobs: Record<string, Job>; members: Member[]; assets: Asset[]; waiting: Action[]; refused: Refused[] };

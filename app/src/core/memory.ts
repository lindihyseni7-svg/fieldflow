import type { Action, Job, Memory, SyncAnswer } from "./types";

export const empty: Memory = { version: 0, jobs: {}, members: [], assets: [], waiting: [], refused: [] };

/** Shows a job as it will be when the waiting actions have arrived. The server decides the same way, but later. */
export function withAction(job: Job, action: Action, by: string): Job {
  const event = (kind: Job["events"][number]["kind"], text: string | null = null) => ({ id: action.id, by, kind, at: action.at, text, latitude: action.latitude ?? null, longitude: action.longitude ?? null, waits: true });
  switch (action.kind) {
    case "Leave": return job.status === "Open" && !job.leftAt ? { ...job, acceptedAt: job.acceptedAt ?? action.at, leftAt: action.at, events: [...job.events, event("Left")] } : job;
    case "Accept": return job.status === "Open" && !job.acceptedAt ? { ...job, acceptedAt: action.at, events: [...job.events, event("Accepted")] } : job;
    case "Arrive": return job.status === "Open" && !job.arrivedAt ? { ...job, acceptedAt: job.acceptedAt ?? action.at, arrivedAt: action.at, events: [...job.events, event("Arrived")] } : job;
    case "Wait": { const waitsFor = action.text === "Parts" || action.text === "Customer" ? action.text : null; return waitsFor === job.waitsFor ? job : { ...job, waitsFor, events: [...job.events, event(waitsFor ? "Waiting" : "GoesOn", waitsFor)] }; }
    case "Answer": return { ...job, events: [...job.events, event("Answer", action.text ?? "")] };
    case "Material": {
      const others = job.materials.filter(({ id }) => id !== action.itemId);
      return { ...job, materials: action.amount ? [...others, { id: action.itemId!, name: action.text ?? "", amount: action.amount, price: action.price ?? 0 }] : others };
    }
    case "Start": return job.status === "Open" ? { ...job, status: "Started", waitsFor: null, startedAt: action.at, events: [...job.events, event("Started")] } : job;
    case "Note": return { ...job, events: [...job.events, event("Note", action.text ?? "")] };
    case "Check": return { ...job, checklist: job.checklist.map((item) => (item.id === action.itemId ? { ...item, done: action.done ?? false } : item)) };
    case "Photo": return { ...job, photos: [...job.photos, { id: action.photoId!, url: "", waits: true }], events: [...job.events, event("Photo", action.photoId)] };
    case "Finish": return job.status === "Done" ? job : { ...job, status: "Done", waitsFor: null, startedAt: job.startedAt ?? action.at, doneAt: action.at, summary: action.text ?? null, signedBy: action.signedBy ?? null, signature: action.signature ?? null, events: [...job.events, event("Finished", action.text)] };
  }
}

/** A phone can have jobs from an older version of the app. It asks for them again, and keeps the work that waits. */
export function readMemory(text: string | null): Memory {
  if (!text) return empty;
  const memory = JSON.parse(text) as Memory;
  return Object.values(memory.jobs).every((job) => Array.isArray(job.needs)) && Array.isArray(memory.assets) ? memory : { ...memory, assets: [], version: 0, jobs: {} };
}

/** The jobs as people see them: what the server knows, and on top of it what still waits on this phone. */
export function visibleJobs(memory: Memory, by: string): Job[] {
  const jobs = { ...memory.jobs };
  for (const action of memory.waiting) { const job = jobs[action.jobId]; if (job) jobs[action.jobId] = withAction(job, action, by); }
  return Object.values(jobs).sort((a, b) => `${a.plannedFor} ${a.plannedTime ?? "99"}`.localeCompare(`${b.plannedFor} ${b.plannedTime ?? "99"}`) || a.number - b.number);
}

/** Takes the answer in. Only the actions that were sent leave the queue: new ones can have come in the meantime. */
export function merge(memory: Memory, sent: Action[], answer: SyncAnswer): Memory {
  const jobs = { ...memory.jobs };
  const refused = answer.refused.flatMap(({ id, reason }) => { const action = sent.find((one) => one.id === id); return action ? [{ action, reason, job: memory.jobs[action.jobId]?.title ?? "A job" }] : []; });
  for (const id of answer.gone) delete jobs[id];
  for (const job of answer.jobs) jobs[job.id] = job;
  const ids = new Set(sent.map(({ id }) => id));
  return { version: answer.version, jobs, members: answer.members, assets: answer.assets, waiting: memory.waiting.filter(({ id }) => !ids.has(id)), refused: [...memory.refused, ...refused] };
}

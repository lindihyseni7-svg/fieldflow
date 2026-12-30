import { describe, expect, it } from "vitest";
import { addDays, dayName, duration, readTime } from "./days";
import { empty, merge, visibleJobs } from "./memory";
import type { Action, Job } from "./types";

const job = (id: string, more: Partial<Job> = {}): Job => ({ id, number: 1, memberId: "me", status: "Open", title: `Job ${id}`, customer: "", address: "", phone: null, details: null, plannedFor: "2027-03-15", plannedTime: null, checklist: [{ id: "p1", text: "Valve", done: false }], startedAt: null, doneAt: null, summary: null, signedBy: null, signature: null, report: null, events: [], photos: [], ...more });
const action = (id: string, jobId: string, kind: Action["kind"], more: Partial<Action> = {}): Action => ({ id, jobId, kind, at: "2027-03-15T10:00:00Z", ...more });
const answer = { version: 5, jobs: [], gone: [], refused: [], members: [] };

describe("what a phone remembers", () => {
  it("shows waiting actions at once", () => {
    const memory = { ...empty, jobs: { a: job("a") }, waiting: [action("1", "a", "Start"), action("2", "a", "Check", { itemId: "p1", done: true }), action("3", "a", "Finish", { text: "Repaired" }), action("4", "gone", "Start")] };
    const [shown] = visibleJobs(memory, "Driton");
    expect(shown).toMatchObject({ status: "Done", summary: "Repaired", checklist: [{ done: true }] });
    expect(shown!.events.map(({ kind, waits }) => [kind, waits])).toEqual([["Started", true], ["Finished", true]]);
    expect(memory.jobs.a.status).toBe("Open");
  });

  it("keeps actions that came while others were on their way", () => {
    const sent = [action("1", "a", "Start")];
    const memory = { ...empty, jobs: { a: job("a") }, waiting: [...sent, action("2", "a", "Note", { text: "New" })] };
    const after = merge(memory, sent, { ...answer, jobs: [job("a", { status: "Started" })] });
    expect(after.waiting.map(({ id }) => id)).toEqual(["2"]);
    expect(after.jobs.a!.status).toBe("Started");
    expect(after.version).toBe(5);
  });

  it("keeps what was refused, with the words that somebody wrote", () => {
    const sent = [action("1", "a", "Finish", { text: "Two hours of work" })];
    const after = merge({ ...empty, jobs: { a: job("a") }, waiting: sent }, sent, { ...answer, gone: ["a"], refused: [{ id: "1", reason: "Cancelled" }] });
    expect(after.jobs).toEqual({});
    expect(after.refused).toEqual([{ action: sent[0], job: "Job a", reason: "Cancelled" }]);
  });

  it("sorts by day and time", () => {
    const jobs = { a: job("a"), b: job("b", { plannedTime: "11:00:00" }), c: job("c", { plannedTime: "08:30:00" }), d: job("d", { plannedFor: "2027-03-14" }) };
    expect(visibleJobs({ ...empty, jobs }, "").map(({ id }) => id)).toEqual(["d", "c", "b", "a"]);
  });
});

describe("days", () => {
  it("names them", () => {
    expect(addDays("2027-02-28", 1)).toBe("2027-03-01");
    expect(addDays("2027-03-28", 1)).toBe("2027-03-29");
    expect(dayName("2027-03-16", "2027-03-15")).toBe("Tomorrow");
    expect(dayName("2027-03-20", "2027-03-15")).toBe("Saturday, 20 March");
    expect(duration("2027-03-15T10:00:00Z", "2027-03-15T11:15:00Z")).toBe("1 h 15 min");
    expect(duration("2027-03-15T10:00:00Z", "2027-03-15T10:00:40Z")).toBe("less than a minute");
  });
  it.each([["8", "08:00"], ["830", "08:30"], ["8.30", "08:30"], ["23:59", "23:59"], ["24", null], ["8:75", null], ["soon", null]])("reads the time %s", (text, time) => expect(readTime(text)).toBe(time));
});

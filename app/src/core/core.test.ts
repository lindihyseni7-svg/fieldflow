import { describe, expect, it } from "vitest";
import { addDays, readDay, dayName, duration, readTime, weekOf } from "./days";
import { conflicts, customersOf, nextService, hoursOf, jobsAsCsv } from "./insight";
import { adviceFor } from "./advice";
import { stateOf } from "./state";
import { newsOf } from "./news";
import { statsOf } from "./stats";
import { empty, merge, readMemory, visibleJobs } from "./memory";
import type { Action, Job, JobEvent, Member } from "./types";

const job = (id: string, more: Partial<Job> = {}): Job => ({ id, number: 1, memberId: "me", status: "Open", type: "Water", isUrgent: false, latitude: null, longitude: null, materials: [], leftAt: null, acceptedAt: null, arrivedAt: null, waitsFor: null, isRequest: false, minutes: 60, needs: [], assetId: null, page: "/r/x", stars: null, opinion: null, title: `Job ${id}`, customer: "", address: "", phone: null, details: null, plannedFor: "2027-03-15", plannedTime: null, checklist: [{ id: "p1", text: "Valve", done: false }], startedAt: null, doneAt: null, summary: null, signedBy: null, signature: null, events: [], photos: [], ...more });
const action = (id: string, jobId: string, kind: Action["kind"], more: Partial<Action> = {}): Action => ({ id, jobId, kind, at: "2027-03-15T10:00:00Z", ...more });
const answer = { version: 5, jobs: [], gone: [], refused: [], members: [], assets: [] };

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

describe("work on a phone", () => {
  it("adds, changes and removes material, and leaves only once", () => {
    const waiting = [action("1", "a", "Leave"), action("2", "a", "Leave", { at: "2027-03-15T11:00:00Z" }), action("3", "a", "Material", { itemId: "m1", text: "Seal", amount: 1, price: 2 }), action("4", "a", "Material", { itemId: "m1", text: "Seal", amount: 3, price: 2 }), action("5", "a", "Material", { itemId: "m2", text: "Pipe", amount: 1 }), action("6", "a", "Material", { itemId: "m2", amount: 0 })];
    const [shown] = visibleJobs({ ...empty, jobs: { a: job("a") }, waiting }, "Driton");
    expect(shown).toMatchObject({ leftAt: "2027-03-15T10:00:00Z", materials: [{ id: "m1", name: "Seal", amount: 3, price: 2 }] });
  });

  it("asks again for jobs from an older app, and keeps the work", () => {
    const old = { ...empty, version: 9, jobs: { a: { id: "a" } }, waiting: [action("1", "a", "Start")] };
    expect(readMemory(JSON.stringify(old))).toMatchObject({ version: 0, jobs: {}, waiting: [{ id: "1" }] });
    expect(readMemory(null)).toBe(empty);
  });
});

describe("what the office wants to know", () => {
  const done = (id: string, from: string, to: string, more: Partial<Job> = {}) => job(id, { status: "Done", startedAt: from, doneAt: to, ...more });

  it("puts the jobs of a customer together", () => {
    const found = customersOf([job("a", { customer: "Drita " }), job("b", { customer: "drita", plannedFor: "2027-03-20", address: "New street 1", stars: 4 }), job("c", { customer: "Valon", stars: null })]);
    expect(found.map(({ name, address, jobs, stars }) => [name, address, jobs.length, stars])).toEqual([["drita", "New street 1", 2, 4], ["Valon", "", 1, null]]);
  });

  it("counts the hours of a week", () => {
    const week = weekOf("2027-03-17");
    expect([week[0], week[6]]).toEqual(["2027-03-15", "2027-03-21"]);
    const jobs = [done("a", "2027-03-15T08:00:00", "2027-03-15T09:30:00"), done("b", "2027-03-15T10:00:00", "2027-03-15T10:30:00"), done("c", "2027-03-22T10:00:00", "2027-03-22T11:00:00"), job("d")];
    expect(hoursOf(jobs, "me", week)).toEqual([120, 0, 0, 0, 0, 0, 0]);
  });

  it("finds two jobs at the same time", () => {
    const at = { plannedTime: "08:30:00" };
    expect(conflicts([job("a", at), job("b", at), job("c", { ...at, memberId: "other" }), job("d", { ...at, memberId: null }), job("e", { ...at, memberId: null })])).toEqual(new Set(["a", "b"]));
  });

  it("writes a table that is harmless in a spreadsheet", () => {
    const lines = jobsAsCsv([job("a", { title: "=1+1", customer: 'Café "Dodona"', materials: [{ id: "1", name: "x", amount: 2, price: 1.5 }] })], []).split("\r\n");
    expect(lines[1]).toBe(`1,2027-03-15,,'=1+1,"Café ""Dodona""",,,Open,,3.00,`);
  });
});

const person = (id: string, more: Partial<Member> = {}): Member => ({ id, name: `${id} Hoxha`, role: "Worker", skills: [], tools: [], awayUntil: null, latitude: null, longitude: null, seenAt: null, ...more });
const event = (id: string, kind: JobEvent["kind"], more: Partial<JobEvent> = {}): JobEvent => ({ id, kind, by: "Mira", at: "2027-03-15T09:00:00Z", text: null, latitude: null, longitude: null, ...more });

describe("who fits best", () => {
  const now = new Date("2027-03-15T08:00:00");
  const near = { latitude: 42.66, longitude: 21.16 }, far = { latitude: 42.9, longitude: 21.4 };
  const wanted = job("w", { memberId: null, plannedTime: "10:00:00", needs: ["gas meter"], ...near });

  it("puts skill, tools and a free hour first, and says why", () => {
    const people = [person("busy", { skills: ["Water"], tools: ["Gas meter"] }), person("fits", { skills: ["Water"], tools: ["Gas meter"] }), person("other", { skills: ["Electric"] }), person("away", { skills: ["Water"], awayUntil: "2027-03-16" })];
    const found = adviceFor(wanted, [wanted, job("b", { memberId: "busy", plannedTime: "09:30:00", ...near })], people, now);
    expect(found.map(({ member }) => member.id)).toEqual(["fits", "busy", "other", "away"]);
    expect(found.map(({ isPossible }) => isPossible)).toEqual([true, true, true, false]);
    expect(found[1]!.reasons).toContainEqual({ isGood: false, text: "Has “Job b” at 09:30" });
    expect(found[2]!.reasons).toContainEqual({ isGood: false, text: "Needs a gas meter" });
  });

  it("prefers who is near", () => {
    const jobs = [job("a", { memberId: "one", plannedTime: "08:00:00", ...far }), job("b", { memberId: "two", plannedTime: "08:00:00", ...near })];
    expect(adviceFor({ ...wanted, needs: [] }, jobs, [person("one"), person("two")], now)[0]!.member.id).toBe("two");
  });
});

describe("words for the office", () => {
  it("knows ten states", () => {
    const states = [job("a", { isRequest: true }), job("a", { memberId: null }), job("a"), job("a", { acceptedAt: "x" }), job("a", { leftAt: "x" }), job("a", { arrivedAt: "x" }), job("a", { status: "Started" }), job("a", { status: "Started", waitsFor: "Parts" }), job("a", { waitsFor: "Customer" }), job("a", { status: "Done" }), job("a", { status: "Cancelled" })];
    expect(states.map(stateOf)).toEqual(["Request", "New", "Assigned", "Accepted", "On the way", "Arrived", "Working", "Waits for parts", "Waits for the customer", "Done", "Cancelled"]);
  });

  it("tells each side only what is new for them", () => {
    const jobs = [job("a", { events: [event("1", "Assigned", { text: "Driton" }), event("2", "Finished", { by: "Driton", at: "2027-03-15T11:00:00Z" }), event("3", "Message", { by: "Nora", text: "Hello", at: "2027-03-15T10:00:00Z" }), event("4", "Note", { by: "Driton" })] })];
    expect(newsOf(jobs, { name: "Mira", role: "Manager" }).map(({ event: { id } }) => id)).toEqual(["2", "3"]);
    expect(newsOf(jobs, { name: "Driton", role: "Worker" }).map(({ event: { id } }) => id)).toEqual(["3", "1"]);
  });

  it("counts only what can be counted", () => {
    const done = { status: "Done", plannedTime: "08:00:00", startedAt: "2027-03-15T08:10:00", doneAt: "2027-03-15T09:10:00" } as const;
    const stats = statsOf([job("a", { ...done, stars: 4, leftAt: "2027-03-15T07:50:00", arrivedAt: "2027-03-15T08:05:00" }), job("b", { ...done, startedAt: "2027-03-15T08:40:00", events: [event("1", "Reopened")] }), job("c")], "2027-03-10", "2027-03-15");
    expect(stats).toMatchObject({ done: 2, minutes: 45, onTime: 0.5, once: 0.5, travel: 15, stars: 4 });
    expect(statsOf([], "2027-03-10", "2027-03-15")).toMatchObject({ done: 0, minutes: null, onTime: null, once: null, travel: null, stars: null });
  });

  it("knows when a device needs a service", () => {
    const asset = { id: "x", type: "Heating" as const, name: "Boiler", customer: "", address: "", serial: null, installedOn: "2025-01-31", warrantyUntil: null, everyMonths: 12, notes: null };
    expect(nextService(asset, [])).toBe("2026-01-31");
    expect(nextService(asset, [job("a", { assetId: "x", status: "Done", doneAt: "2026-03-01T10:00:00" })])).toBe("2027-03-01");
    expect(nextService({ ...asset, everyMonths: null }, [])).toBeNull();
    expect(readDay("31.1.2025")).toBe("2025-01-31");
    expect(readDay("30.2.2025")).toBeNull();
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

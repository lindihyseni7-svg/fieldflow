import { clock, dayOf, longDay } from "./days";
import { hoursText, isOver, minuteOf, overlaps } from "./insight";
import type { Job, Member } from "./types";

export type Reason = { isGood: boolean; text: string };
export type Advice = { member: Member; isPossible: boolean; score: number; reasons: Reason[] };
type Place = { latitude: number | null; longitude: number | null };

/** A guess for a drive in a town: the straight line, a third longer because of the streets, with 30 km/h. */
export function driveMinutes(from: Place, to: Place) {
  if (from.latitude === null || from.longitude === null || to.latitude === null || to.longitude === null) return null;
  const angle = (degrees: number) => (degrees * Math.PI) / 180;
  const half = Math.sin(angle(to.latitude - from.latitude) / 2) ** 2 + Math.cos(angle(from.latitude)) * Math.cos(angle(to.latitude)) * Math.sin(angle(to.longitude - from.longitude) / 2) ** 2;
  return Math.ceil((12742 * Math.asin(Math.sqrt(half)) * 1.33 * 60) / 30);
}

const a = (thing: string) => `${/^[aeiou]/i.test(thing) ? "an" : "a"} ${thing}`;
/**
 * Who should do this job? The best person comes first, with the reasons in words.
 * It only recommends: somebody in the office decides.
 */
export function adviceFor(job: Job, jobs: Job[], members: Member[], now: Date): Advice[] {
  return members.filter(({ role }) => role === "Worker").map((member) => {
    const reasons: Reason[] = [];
    let score = 0;
    const say = (points: number, text: string) => { score += points; reasons.push({ isGood: points >= 0, text }); };
    if (member.awayUntil && job.plannedFor <= member.awayUntil && job.plannedFor >= dayOf(now)) return { member, isPossible: false, score: -1000, reasons: [{ isGood: false, text: `Away until ${longDay(member.awayUntil)}` }] };

    // Without any skills in the list, nobody knows. That is no reason against a person.
    if (member.skills.includes(job.type)) say(40, `Knows ${job.type === "Other" ? "all-round work" : job.type.toLowerCase()}`);
    else if (member.skills.length > 0) say(-40, `${job.type === "Other" ? "All-round work" : job.type} is not on their list`);
    const tools = member.tools.map((tool) => tool.toLowerCase());
    for (const need of job.needs) if (tools.includes(need.toLowerCase())) say(8, `Has ${a(need.toLowerCase())}`); else say(-25, `Needs ${a(need.toLowerCase())}`);

    const day = jobs.filter((other) => other.id !== job.id && other.memberId === member.id && other.plannedFor === job.plannedFor && other.status !== "Cancelled");
    const same = day.find((other) => !isOver(other) && overlaps(job, other));
    if (same) say(-50, `Has “${same.title}” at ${clock(same.plannedTime)}`);
    const load = day.reduce((sum, { minutes }) => sum + minutes, 0);
    say(load > 420 ? -20 : 0, load === 0 ? "Free all day" : `${hoursText(load)} of work that day`);
    score -= load / 30;

    // From where will they come? From the job before, or from the first one of the day.
    const placed = day.filter(({ latitude }) => latitude !== null);
    const at = job.plannedTime ? minuteOf(job.plannedTime) : 1440;
    const before = placed.filter(({ plannedTime }) => plannedTime !== null && minuteOf(plannedTime) <= at).at(-1) ?? placed[0];
    const drive = before && driveMinutes(before, job);
    if (drive != null) { score -= Math.min(30, drive) * (job.isUrgent ? 1.5 : 1); reasons.push({ isGood: drive <= 15, text: drive < 2 ? `Is at “${before!.title}” next door` : `About ${drive} min from “${before!.title}”` }); }
    return { member, isPossible: true, score, reasons };
  }).sort((one, other) => other.score - one.score || one.member.name.localeCompare(other.member.name));
}

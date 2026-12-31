import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import ChevronLeft from "lucide-react-native/icons/chevron-left";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import X from "lucide-react-native/icons/x";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { addDays, clock, dayName, dayOf, shortDay, weekOf } from "../core/days";
import { conflicts, isOver, minuteOf } from "../core/insight";
import { stateOf } from "../core/state";
import type { Job, Member } from "../core/types";
import { Assign } from "../parts/assign";
import { JobCard } from "../parts/job-card";
import { MapView } from "../parts/map";
import { Shell } from "../parts/shell";
import { Badge, Button, Card, Choice, Face, RoundButton, Status, styles, Tap, Txt, typeIcons, useIsWide, Wrong } from "../parts/ui";
import { useRun } from "../parts/use-run";
import { Draggable, DropZone } from "../platform/drag";
import { useStore } from "../store";
import { useTheme } from "../theme";

type View3 = "day" | "week" | "map";
const from = 7, until = 19, hour = 62;

export default function Dispatch() {
  const theme = useTheme();
  const router = useRouter();
  const isWide = useIsWide();
  const { view: asked, job: chosen } = useLocalSearchParams<{ view?: string; job?: string }>();
  const { me, jobs, members, ask } = useStore();
  const { problem, run } = useRun();
  const today = dayOf(new Date());
  const [day, setDay] = useState(today);
  if (me === undefined) return null;
  if (me === null) return <Redirect href="/" />;
  if (me.role !== "Manager") return <Redirect href="/map" />;
  const view: View3 = asked === "week" || asked === "map" ? asked : "day";
  const go = (next: View3) => router.setParams({ view: next, job: "" });
  const choose = (id: string) => router.setParams({ job: id === chosen ? "" : id });
  const active = jobs.filter(({ status }) => status !== "Cancelled");
  const people = members.filter((member) => member.role === "Worker" || active.some(({ memberId }) => memberId === member.id));
  const free = active.filter((job) => !job.memberId && !isOver(job) && !job.waitsFor);
  const job = active.find(({ id }) => id === chosen);
  const crash = conflicts(jobs);
  const move = (id: string, plannedFor: string, memberId: string | null, plannedTime?: string) => {
    const one = jobs.find((each) => each.id === id);
    if (!one || one.plannedFor === plannedFor && one.memberId === memberId && !plannedTime) return;
    void run("move", () => ask("POST", `/jobs/${id}/move`, { plannedFor, memberId, plannedTime }));
  };
  const title = view === "week" ? `${shortDay(weekOf(day)[0]!)} to ${shortDay(weekOf(day)[6]!)}` : dayName(day, today);
  const jump = view === "week" ? 7 : 1;
  const parts = { day, jobs: active, people, free, chosen, choose, crash, move, today };

  return (
    <Shell title="Dispatch" width={1500} lead={isWide ? "Pull a job to a person and a time, or press it to see who fits best." : "Press a job to see who fits best."}
      actions={<View role="radiogroup" aria-label="How to look at it" style={styles.row}>{([["day", "Day"], ["week", "Week"], ["map", "Map"]] as const).map(([one, label]) => <Choice key={one} label={label} isChosen={view === one} onPress={() => go(one)} />)}</View>}>
      <View style={[styles.row, { justifyContent: "space-between" }]}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flexShrink: 1 }}><RoundButton label="Back in time" icon={(color) => <ChevronLeft color={color} />} onPress={() => setDay(addDays(day, -jump))} /><Txt kind="head" level={2} style={{ minWidth: isWide ? 190 : undefined, flexShrink: 1, textAlign: "center" }}>{title}</Txt><RoundButton label="Forward in time" icon={(color) => <ChevronRight color={color} />} onPress={() => setDay(addDays(day, jump))} />{day !== today && <Button small tone="soft" label="Today" onPress={() => setDay(today)} />}</View>
      </View>
      <Wrong>{problem}</Wrong>
      {job && <Card style={{ borderWidth: 2, borderColor: theme.blue }}>
        <View style={{ flexDirection: "row", gap: 12, alignItems: "flex-start" }}><View style={{ flex: 1, gap: 4 }}><View style={styles.row}><Status job={job} />{job.isUrgent && <Badge label="Urgent" tone="bad" />}</View><Txt kind="head" level={2}>{job.title}</Txt><Txt kind="small" color={theme.quiet}>{job.customer}, {job.address}</Txt></View><RoundButton label="Close" icon={(color) => <X color={color} size={20} />} onPress={() => choose(job.id)} /></View>
        {job.status === "Open" ? <Assign key={job.id} job={job} onDone={() => choose(job.id)} /> : <Txt>{job.status === "Done" ? "This job is finished." : "Somebody works on it already."}</Txt>}
        <Button small tone="soft" label="Open the job" onPress={() => router.push({ pathname: "/job/[id]", params: { id: job.id } })} style={{ alignSelf: "flex-start" }} />
      </Card>}
      {view === "map" ? <OnMap {...parts} /> : view === "week" ? isWide ? <Week {...parts} /> : <WeekList {...parts} /> : isWide ? <Day {...parts} /> : <DayList {...parts} />}
    </Shell>
  );
}

type Parts = { day: string; jobs: Job[]; people: Member[]; free: Job[]; chosen?: string; choose: (id: string) => void; crash: Set<string>; move: (id: string, day: string, memberId: string | null, time?: string) => void; today: string };

/** A job as a small coloured piece of paper. */
function Slip({ job, isChosen, isCrash, onPress, isTall = true, withDay }: { job: Job; isChosen: boolean; isCrash: boolean; onPress: () => void; isTall?: boolean; withDay?: string }) {
  const theme = useTheme();
  const [back, front] = theme.types[job.type];
  const Icon = typeIcons[job.type];
  const state = stateOf(job);
  return (
    <Tap role="button" aria-pressed={isChosen} onPress={onPress} style={{ flexGrow: 1, backgroundColor: back, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 7, borderWidth: 2, borderColor: isChosen ? theme.blue : isCrash ? theme.bad : back, gap: 1, overflow: "hidden" }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}><Icon size={15} color={front} strokeWidth={2.5} /><Txt kind="smallStrong" color={front} numberOfLines={1} style={{ fontSize: 13, lineHeight: 18, flex: 1 }}>{withDay ? `${withDay} ` : ""}{job.plannedTime ? clock(job.plannedTime) : withDay ? "" : "Any time"}{state !== "Assigned" && state !== "New" ? ` · ${state}` : ""}{isCrash ? " · Overlaps" : ""}{job.isUrgent && !isOver(job) ? " · Urgent" : ""}</Txt></View>
      <Txt kind="smallStrong" numberOfLines={isTall ? 2 : 1} style={{ lineHeight: 19 }}>{job.title}</Txt>
      {isTall && <Txt kind="small" numberOfLines={1} style={{ fontSize: 13, lineHeight: 17 }}>{job.customer}</Txt>}
    </Tap>
  );
}

const mark = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}:00`;
/** The board: one column for each person, and the hours from top to bottom. */
function Day({ day, jobs, people, free, chosen, choose, crash, move, today }: Parts) {
  const theme = useTheme();
  const height = (until - from) * hour;
  const all = jobs.filter(({ plannedFor }) => plannedFor === day);
  const now = new Date();
  const line = day === today ? (now.getHours() + now.getMinutes() / 60 - from) * hour : -1;
  const slip = (job: Job, isTall: boolean) => <Slip job={job} isTall={isTall} isChosen={chosen === job.id} isCrash={crash.has(job.id)} onPress={() => choose(job.id)} />;
  return (
    <View style={{ flexDirection: "row", gap: 16, alignItems: "flex-start" }}>
      <DropZone onDrop={(id) => move(id, day, null)} overColor={theme.blueSoft} style={{ width: 232, backgroundColor: theme.paper, borderRadius: 22, padding: 14, gap: 10 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between" }}><Txt kind="strong">Nobody yet</Txt><Txt kind="strong" color={theme.quiet}>{free.length}</Txt></View>
        {free.map((job) => <Draggable key={job.id} id={job.id}><Slip job={job} withDay={job.plannedFor === day ? undefined : shortDay(job.plannedFor)} isChosen={chosen === job.id} isCrash={false} onPress={() => choose(job.id)} /></Draggable>)}
        {free.length === 0 && <Txt kind="small" color={theme.quiet}>Every job has somebody.</Txt>}
      </DropZone>
      <ScrollView horizontal style={{ flex: 1, backgroundColor: theme.paper, borderRadius: 22 }} contentContainerStyle={{ flexGrow: 1, padding: 14 }} tabIndex={0} role="region" aria-label="The day of each person">
        <View style={{ width: 50, paddingTop: 92 }}>{Array.from({ length: until - from }, (_, index) => <Txt key={index} kind="small" color={theme.quiet} style={{ height: hour, marginTop: index ? 0 : -9, fontSize: 13 }}>{from + index}:00</Txt>)}</View>
        {people.map((member) => {
          const own = all.filter(({ memberId }) => memberId === member.id);
          const isAway = member.awayUntil !== null && day <= member.awayUntil && day >= today;
          return (
            <View key={member.id} style={{ flex: 1, minWidth: 172, paddingHorizontal: 5 }}>
              <View style={{ height: 52, flexDirection: "row", gap: 9, alignItems: "center" }}><Face name={member.name} size={36} /><View style={{ flex: 1 }}><Txt kind="smallStrong" numberOfLines={1}>{member.name}</Txt><Txt kind="small" color={isAway ? theme.bad : theme.quiet} numberOfLines={1} style={{ fontSize: 13, lineHeight: 17 }}>{isAway ? "Away" : `${own.length} ${own.length === 1 ? "job" : "jobs"}`}</Txt></View></View>
              <View style={{ height: 40, gap: 4, overflow: "hidden" }}>{own.filter(({ plannedTime }) => !plannedTime).slice(0, 1).map((job) => <Draggable key={job.id} id={job.id} isOff={job.status !== "Open"}>{slip(job, false)}</Draggable>)}</View>
              <DropZone onDrop={(id, y) => move(id, day, member.id, mark(Math.max(from * 60, Math.min((until - 1) * 60, Math.round((from * 60 + (y / hour) * 60 - 15) / 30) * 30))))} overColor={theme.blueSoft} style={{ height, position: "relative", backgroundColor: theme.soft, borderRadius: 16 }}>
                {Array.from({ length: until - from - 1 }, (_, index) => <View key={index} style={{ position: "absolute", left: 0, right: 0, top: (index + 1) * hour, height: 1, backgroundColor: theme.line }} />)}
                {line >= 0 && line <= height && <View style={{ position: "absolute", left: 0, right: 0, top: line, height: 2, backgroundColor: theme.bad }} />}
                {own.filter(({ plannedTime }) => plannedTime).map((job) => {
                  const start = minuteOf(job.plannedTime!) / 60;
                  const top = Math.min(height - 40, Math.max(0, (start - from) * hour));
                  // Two at the same time stand side by side.
                  const beside = own.filter((other) => other.id !== job.id && other.plannedTime && minuteOf(other.plannedTime) < minuteOf(job.plannedTime!) + job.minutes && minuteOf(job.plannedTime!) < minuteOf(other.plannedTime) + other.minutes);
                  const place = beside.filter((other) => other.plannedTime! < job.plannedTime! || other.plannedTime === job.plannedTime && other.number < job.number).length;
                  const tall = Math.max(42, (job.minutes / 60) * hour - 3);
                  return <Draggable key={job.id} id={job.id} isOff={job.status !== "Open"} style={{ position: "absolute", top, height: Math.min(tall, height - top), left: `${(place * 100) / (beside.length + 1)}%`, width: `${100 / (beside.length + 1)}%`, padding: 1 }}>{slip(job, tall > 58)}</Draggable>;
                })}
              </DropZone>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

function Week({ day, jobs, people, chosen, choose, crash, move, today }: Parts) {
  const theme = useTheme();
  const days = weekOf(day);
  return (
    <View style={{ backgroundColor: theme.paper, borderRadius: 22, padding: 14, gap: 6 }}>
      <View style={{ flexDirection: "row", gap: 6 }}><View style={{ width: 120 }} />{days.map((one) => <View key={one} style={{ flex: 1, alignItems: "center", paddingVertical: 6, borderRadius: 14, backgroundColor: one === today ? theme.sun : "transparent" }}><Txt kind="smallStrong" color={one === today ? theme.navy : theme.ink}>{shortDay(one)}</Txt></View>)}</View>
      {[...people, null].map((member) => (
        <View key={member?.id ?? "free"} style={{ flexDirection: "row", gap: 6 }}>
          <View style={{ width: 120, gap: 6, paddingTop: 8 }}>{member ? <><Face name={member.name} size={36} /><Txt kind="smallStrong">{member.name}</Txt></> : <Txt kind="smallStrong" color={theme.bad}>Nobody yet</Txt>}</View>
          {days.map((one) => <DropZone key={one} onDrop={(id) => move(id, one, member?.id ?? null)} overColor={theme.blueSoft} style={{ flex: 1, minHeight: 92, backgroundColor: theme.soft, borderRadius: 14, padding: 4, gap: 4 }}>{jobs.filter((job) => job.plannedFor === one && job.memberId === (member?.id ?? null)).map((job) => <Draggable key={job.id} id={job.id} isOff={job.status !== "Open"}><Slip job={job} isChosen={chosen === job.id} isCrash={crash.has(job.id)} onPress={() => choose(job.id)} isTall={false} /></Draggable>)}</DropZone>)}
        </View>
      ))}
    </View>
  );
}

function DayList({ day, jobs, people, free, chosen, choose, crash }: Parts) {
  const theme = useTheme();
  return (
    <>
      {free.length > 0 && <Card title="Nobody yet"><View style={{ gap: 8 }}>{free.map((job) => <Slip key={job.id} job={job} withDay={job.plannedFor === day ? undefined : shortDay(job.plannedFor)} isChosen={chosen === job.id} isCrash={false} onPress={() => choose(job.id)} />)}</View></Card>}
      {people.map((member) => { const own = jobs.filter((job) => job.memberId === member.id && job.plannedFor === day); return <Card key={member.id}><View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}><Face name={member.name} /><Txt kind="head" level={2}>{member.name}</Txt></View>{own.length === 0 ? <Txt color={theme.quiet}>Nothing planned.</Txt> : <View style={{ gap: 8 }}>{own.map((job) => <Slip key={job.id} job={job} isChosen={chosen === job.id} isCrash={crash.has(job.id)} onPress={() => choose(job.id)} />)}</View>}</Card>; })}
    </>
  );
}

function WeekList({ day, jobs, people, chosen, choose, crash, today }: Parts) {
  const theme = useTheme();
  return <>{weekOf(day).map((one) => { const all = jobs.filter(({ plannedFor }) => plannedFor === one); return <Card key={one} title={dayName(one, today)}>{all.length === 0 ? <Txt color={theme.quiet}>Nothing planned.</Txt> : <View style={{ gap: 10 }}>{all.map((job) => <View key={job.id} style={{ gap: 3 }}><Txt kind="small" color={job.memberId ? theme.quiet : theme.bad}>{people.find(({ id }) => id === job.memberId)?.name ?? "Nobody yet"}</Txt><Slip job={job} isChosen={chosen === job.id} isCrash={crash.has(job.id)} onPress={() => choose(job.id)} /></View>)}</View>}</Card>; })}</>;
}

function OnMap({ day, jobs, people, chosen, choose, today }: Parts) {
  const theme = useTheme();
  const isWide = useIsWide();
  const all = jobs.filter((job) => job.plannedFor === day || day === today && job.plannedFor < today && !isOver(job));
  const placed = all.filter(({ latitude }) => latitude !== null);
  const moving = people.filter(({ latitude }) => latitude !== null && day === today);
  return (
    <View style={{ flexDirection: isWide ? "row" : "column", gap: 16 }}>
      <MapView style={{ height: isWide ? 620 : 400, flex: isWide ? 1.6 : undefined }} chosen={chosen} onChoose={choose} people={moving} pins={placed.map((job) => ({ id: job.id, latitude: job.latitude!, longitude: job.longitude!, type: job.type, isDone: job.status === "Done", label: `${job.title}, ${stateOf(job)}` }))} />
      <View style={{ flex: isWide ? 1 : undefined, gap: 10 }}>
        {moving.map((member) => <View key={member.id} style={{ flexDirection: "row", gap: 10, alignItems: "center", backgroundColor: theme.sunSoft, borderRadius: 18, padding: 12 }}><Face name={member.name} size={36} /><Txt kind="small" style={{ flex: 1 }}><Txt kind="smallStrong">{member.name}</Txt> shares the way to the customer.</Txt></View>)}
        {all.length > placed.length && <Txt kind="small" color={theme.quiet}>{all.length - placed.length} {all.length - placed.length === 1 ? "job has" : "jobs have"} no place on the map. Open the job and press “Find it on the map”.</Txt>}
        {all.length === 0 && <Txt>Nothing planned for this day.</Txt>}
        {all.map((job) => <JobCard key={job.id} job={job} who={people.find(({ id }) => id === job.memberId)?.name ?? null} />)}
      </View>
    </View>
  );
}

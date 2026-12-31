import { useRouter } from "expo-router";
import CircleAlert from "lucide-react-native/icons/circle-alert";
import CircleCheck from "lucide-react-native/icons/circle-check";
import Inbox from "lucide-react-native/icons/inbox";
import Plus from "lucide-react-native/icons/plus";
import Truck from "lucide-react-native/icons/truck";
import Wrench from "lucide-react-native/icons/wrench";
import type { ReactNode } from "react";
import { View } from "react-native";
import { clock, ago, dayOf, longDay, weekday } from "../core/days";
import { attention, isLate, isOver } from "../core/insight";
import { newsOf, wordsFor } from "../core/news";
import type { Job, Member } from "../core/types";
import { useStore } from "../store";
import { useTheme } from "../theme";
import { JobCard } from "./job-card";
import { MapView } from "./map";
import { Pulse, Ring, Rise } from "./motion";
import { Shell } from "./shell";
import { hello } from "./today-worker";
import { Button, Card, Face, Tap, Txt, useIsWide } from "./ui";

export function TodayOffice() {
  const theme = useTheme();
  const router = useRouter();
  const isWide = useIsWide();
  const { me, jobs, members } = useStore();
  const now = new Date(), today = dayOf(now);
  const todays = jobs.filter((job) => job.plannedFor === today && job.status !== "Cancelled" && !job.isRequest);
  const done = todays.filter(({ status }) => status === "Done").length;
  const working = jobs.filter(({ status }) => status === "Started"), driving = jobs.filter(({ status, leftAt, arrivedAt }) => status === "Open" && leftAt && !arrivedAt);
  const look = attention(jobs, now);
  const requests = jobs.filter((job) => job.isRequest && !isOver(job)).length;
  const news = newsOf(jobs, me!).slice(0, 7);
  const open = (id: string) => router.push({ pathname: "/job/[id]", params: { id } });
  const name = (job: Job) => members.find(({ id }) => id === job.memberId)?.name ?? null;
  const add = <Button small label="New job" icon={(color) => <Plus color={color} size={19} strokeWidth={2.6} />} onPress={() => router.push("/job/edit")} />;
  if (jobs.length === 0) return <Shell title={`${hello(now)}, ${me!.name.split(" ")[0]}`} kicker={`${weekday(today)}, ${longDay(today)}`}><FirstSteps hasWorker={members.length > 1} /></Shell>;
  return (
    <Shell title={`${hello(now)}, ${me!.name.split(" ")[0]}`} kicker={`${weekday(today)}, ${longDay(today)}`} actions={!isWide && add}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 14 }}>
        <Tile label="done today" value={`${done} of ${todays.length}`} icon={<Ring part={todays.length ? done / todays.length : 0} size={52} width={8} color={theme.good} back={theme.line}><CircleCheck size={20} color={theme.good} /></Ring>} onPress={() => router.push("/jobs?view=done")} />
        <Tile label="at work now" value={`${working.length}`} icon={<IconBox color={theme.blueSoft}><Wrench size={24} color={theme.accent} /></IconBox>} onPress={() => router.push("/plan")} />
        <Tile label="on the way" value={`${driving.length}`} icon={<IconBox color={theme.sun}><Truck size={24} color={theme.navy} /></IconBox>} onPress={() => router.push("/plan?view=map")} />
        <Tile label={requests === 1 ? "new request" : "new requests"} value={`${requests}`} icon={<IconBox color={theme.badSoft}><Inbox size={24} color={theme.bad} /></IconBox>} onPress={() => router.push("/jobs")} />
      </View>
      <View style={{ flexDirection: isWide ? "row" : "column", gap: 20, alignItems: isWide ? "flex-start" : "stretch" }}>
        <View style={{ flex: isWide ? 1.35 : undefined, gap: 20, minWidth: 0 }}>
          <View style={{ gap: 10 }}>
            <View style={{ flexDirection: "row", gap: 10, alignItems: "center" }}><CircleAlert color={look.length ? theme.bad : theme.good} size={24} /><Txt kind="head" level={2}>{look.length ? "Needs a look" : "Nothing needs a look"}</Txt></View>
            {look.slice(0, 5).map(({ job, why }, index) => <Rise key={job.id} delay={index * 70}><JobCard hasDay job={job} who={job.isRequest ? undefined : name(job)} note={why} /></Rise>)}
            {look.length > 5 && <Button small tone="soft" label={`Show all ${look.length}`} onPress={() => router.push("/jobs?view=look")} style={{ alignSelf: "flex-start" }} />}
          </View>
          <Card title="The team now"><View style={{ gap: 18 }}>{members.filter(({ role }) => role === "Worker").map((member) => <Person key={member.id} member={member} jobs={todays.filter(({ memberId }) => memberId === member.id)} now={now} onOpen={open} />)}{members.length < 2 && <Txt>Nobody has joined yet.</Txt>}</View></Card>
        </View>
        <View style={{ flex: isWide ? 1 : undefined, gap: 20, minWidth: 0 }}>
          <Card title="Today on the map" action={<Button small tone="soft" label="Open the map" onPress={() => router.push("/plan?view=map")} />}><MapView isStill style={{ height: 230, borderRadius: 16 }} pins={todays.flatMap(({ id, title, type, status, latitude, longitude }) => latitude !== null && longitude !== null ? [{ id, label: title, type, isDone: status === "Done", latitude, longitude }] : [])} people={members} /></Card>
          <Card title="Latest news"><View style={{ gap: 15 }}>
            {news.map(({ job, event }) => <Tap key={event.id} role="link" onPress={() => open(job.id)} style={{ flexDirection: "row", gap: 12, alignItems: "center" }}><Face name={event.by} size={38} /><View style={{ flex: 1 }}><Txt kind="small"><Txt kind="smallStrong">{event.by}</Txt> {wordsFor(event)}</Txt><Txt kind="small" color={theme.quiet}>{job.title}, {ago(event.at, now)}</Txt></View></Tap>)}
            {news.length === 0 && <Txt color={theme.quiet}>When somebody arrives, finishes or writes, it is here.</Txt>}
          </View></Card>
        </View>
      </View>
    </Shell>
  );
}

const IconBox = ({ color, children }: { color: string; children: ReactNode }) => <View style={{ width: 52, height: 52, borderRadius: 17, backgroundColor: color, alignItems: "center", justifyContent: "center" }}>{children}</View>;
function Tile({ label, value, icon, onPress }: { label: string; value: string; icon: ReactNode; onPress: () => void }) {
  const theme = useTheme();
  return <Tap lift role="link" onPress={onPress} style={{ flexGrow: 1, flexBasis: 158, backgroundColor: theme.paper, borderRadius: 22, padding: 15, gap: 12, flexDirection: "row", alignItems: "center" }}>{icon}<View style={{ flex: 1 }}><Txt kind="head">{value}</Txt><Txt kind="small" color={theme.quiet} style={{ lineHeight: 18 }}>{label}</Txt></View></Tap>;
}

/** What a person does right now, and how far their day is. */
function Person({ member, jobs, now, onOpen }: { member: Member; jobs: Job[]; now: Date; onOpen: (id: string) => void }) {
  const theme = useTheme();
  const working = jobs.find(({ status, waitsFor }) => status === "Started" && !waitsFor), there = jobs.find(({ status, arrivedAt }) => status === "Open" && arrivedAt), driving = jobs.find(({ status, leftAt }) => status === "Open" && leftAt);
  const next = jobs.find(({ status }) => status === "Open");
  const isAway = member.awayUntil !== null && member.awayUntil >= dayOf(now);
  const what = working ? `Works on “${working.title}”` : there ? `Is at ${there.customer}` : driving ? `Drives to ${driving.customer}` : isAway ? `Away until ${longDay(member.awayUntil!)}` : next ? `Next: ${next.title}${next.plannedTime ? ` at ${clock(next.plannedTime)}` : ""}` : jobs.length ? "All done for today" : "Nothing planned for today";
  return (
    <View style={{ flexDirection: "row", gap: 14, alignItems: "center" }}>
      <View><Face name={member.name} size={48} />{(working || driving) && <View style={{ position: "absolute", right: -1, bottom: -1 }}><Pulse color={working ? theme.blue : "#e0a100"} size={14} /></View>}</View>
      <View style={{ flex: 1, gap: 6 }}>
        <View><Txt kind="strong">{member.name}</Txt><Txt kind="small" color={theme.quiet}>{what}</Txt></View>
        {jobs.length > 0 && <View style={{ flexDirection: "row", gap: 5 }}>{jobs.map((job) => <Tap key={job.id} role="link" aria-label={`${job.title}, ${job.status === "Done" ? "done" : job.status === "Started" ? "working" : isLate(job, now) ? "late" : "planned"}`} onPress={() => onOpen(job.id)} style={{ flex: 1, height: 24, justifyContent: "center" }}><View style={{ height: 10, borderRadius: 6, backgroundColor: job.status === "Done" ? theme.good : job.status === "Started" ? theme.blue : job.leftAt ? theme.sun : isLate(job, now) ? theme.bad : theme.edge }} /></Tap>)}</View>}
      </View>
    </View>
  );
}

function FirstSteps({ hasWorker }: { hasWorker: boolean }) {
  const theme = useTheme();
  const router = useRouter();
  const steps = [
    { title: "Write the first job", text: "What has to be done, for whom and where. The app finds the address on the map.", label: "New job", to: "/job/edit" as const, isDone: false },
    { title: "Invite your workers", text: "They join with a code. After that, their jobs are on their phones.", label: "Show the code", to: "/team" as const, isDone: hasWorker },
    { title: "Let customers ask by themselves", text: "Put your own page for requests on your website or on an invoice.", label: "Show the page", to: "/customers" as const, isDone: false },
  ];
  return <><Txt>No open jobs. Three steps, and your team can start.</Txt>{steps.map(({ title, text, label, to, isDone }, index) => <Rise key={title} delay={index * 90}><Card style={{ flexDirection: "row", gap: 16, alignItems: "center", flexWrap: "wrap" }}><View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: isDone ? theme.goodSoft : theme.sun, alignItems: "center", justifyContent: "center" }}>{isDone ? <CircleCheck color={theme.good} /> : <Txt kind="head" color={theme.navy}>{index + 1}</Txt>}</View><View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 220 }}><Txt kind="head" level={2}>{title}</Txt><Txt color={theme.quiet}>{text}</Txt></View><Button small tone={index === 0 ? "main" : "soft"} label={label} onPress={() => router.push(to)} /></Card></Rise>)}</>;
}

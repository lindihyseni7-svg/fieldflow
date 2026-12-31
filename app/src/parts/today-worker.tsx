import { useRouter } from "expo-router";
import MapPin from "lucide-react-native/icons/map-pin";
import { useState } from "react";
import { View } from "react-native";
import { clock, dayName, dayOf, longDay, weekday } from "../core/days";
import { isOver } from "../core/insight";
import type { JobType } from "../core/types";
import { useStore } from "../store";
import { useTheme } from "../theme";
import { JobCard } from "./job-card";
import { NextStep } from "./job-view";
import { Pulse, Ring, Rise } from "./motion";
import { Shell } from "./shell";
import { Card, Choice, Status, styles, Tap, Txt, typeIcons, useIsWide } from "./ui";

export const hello = (now: Date) => now.getHours() < 11 ? "Good morning" : now.getHours() < 18 ? "Hello" : "Good evening";

export function TodayWorker() {
  const theme = useTheme();
  const router = useRouter();
  const isWide = useIsWide();
  const { me, jobs } = useStore();
  const [isDone, setIsDone] = useState(false);
  const now = new Date(), today = dayOf(now);
  const open = jobs.filter((job) => !isOver(job));
  const todays = jobs.filter((job) => job.status !== "Cancelled" && (job.plannedFor === today || job.plannedFor < today && !isOver(job)));
  const ready = todays.filter(({ status }) => status === "Done").length;
  // What runs already comes first, then what is on the way, then the next on the list.
  const next = open.find(({ status, waitsFor }) => status === "Started" && !waitsFor) ?? open.find(({ arrivedAt, leftAt, waitsFor }) => (arrivedAt || leftAt) && !waitsFor) ?? open.find(({ waitsFor }) => !waitsFor);
  const shown = isDone ? jobs.filter(isOver).toReversed() : open.filter(({ id }) => id !== next?.id);
  const groups = Map.groupBy(shown, ({ plannedFor }) => !isDone && plannedFor < today ? "late" : plannedFor);
  return (
    <Shell title={`${hello(now)}, ${me!.name.split(" ")[0]}`} kicker={`${weekday(today)}, ${longDay(today)}`} width={860}>
      <Card style={{ flexDirection: "row", alignItems: "center", gap: 18 }}>
        <Ring part={todays.length ? ready / todays.length : 0} size={74} width={10} color={theme.sun} back={theme.line}><Txt kind="head">{ready}</Txt></Ring>
        <View style={{ flex: 1 }}><Txt kind="head" level={2}>{todays.length === 0 ? "Nothing planned for today" : ready === todays.length ? "All done for today" : `${ready} of ${todays.length} done`}</Txt><Txt color={theme.quiet}>{todays.length === 0 ? "New jobs appear here at once." : ready === todays.length ? "Well done. Enjoy your evening." : `${todays.length - ready} ${todays.length - ready === 1 ? "job is" : "jobs are"} left today.`}</Txt></View>
      </Card>
      {next && !isDone && <Rise><View style={{ backgroundColor: theme.navy, borderRadius: 26, borderWidth: 1, borderColor: theme.line, overflow: "hidden" }}>
        <View aria-hidden style={{ position: "absolute", right: -34, top: -30, opacity: 0.12 }}><BigIcon type={next.type} /></View>
        <Tap role="link" onPress={() => router.push({ pathname: "/job/[id]", params: { id: next.id } })} style={{ padding: 22, gap: 8 }}>
          <View style={styles.row}>{next.status === "Started" && <Pulse color={theme.sun} />}<Txt kind="smallStrong" color={theme.sun}>{next.status === "Started" ? "You work on" : next.leftAt ? "You drive to" : "Next"}{next.plannedTime ? `, ${next.plannedFor === today ? "" : `${dayName(next.plannedFor, today)} `}${clock(next.plannedTime)}` : ""}</Txt>{next.isUrgent && <Status job={next} />}</View>
          <Txt kind="title" color="#ffffff" level={2}>{next.title}</Txt>
          <View style={{ flexDirection: "row", gap: 8 }}><MapPin color="#ffffff" size={20} /><Txt color="#ffffff" style={{ flex: 1 }}>{next.customer}, {next.address}</Txt></View>
        </Tap>
        <View style={{ backgroundColor: theme.paper, padding: 16 }}><NextStep job={next} /></View>
      </View></Rise>}
      <View role="radiogroup" aria-label="Which jobs" style={styles.row}><Choice label="To do" isChosen={!isDone} onPress={() => setIsDone(false)} /><Choice label="Done" isChosen={isDone} onPress={() => setIsDone(true)} /></View>
      {shown.length === 0 && (isDone || !next) && <Txt>{isDone ? "Nothing is finished yet." : "No jobs for you. When the office gives you one, it appears here."}</Txt>}
      {[...groups].map(([day, all]) => <View key={day} style={{ gap: 10 }}><Txt kind="head" level={2} color={day === "late" ? theme.bad : theme.ink}>{day === "late" ? "Not done in time" : dayName(day, today)}</Txt>{all.map((job, index) => <Rise key={job.id} delay={Math.min(index, 6) * 60}><JobCard job={job} /></Rise>)}</View>)}
      {!isWide && <View style={{ height: 8 }} />}
    </Shell>
  );
}

function BigIcon({ type }: { type: JobType }) { const Icon = typeIcons[type]; return <Icon size={210} color="#ffc83d" />; }

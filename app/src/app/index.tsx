import { useRouter } from "expo-router";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { addDays, dayName, dayOf, longDay, weekday } from "../core/days";
import type { Job } from "../core/types";
import { SyncBar, Tabs } from "../parts/frame";
import { JobView } from "../parts/job-view";
import { Ticket } from "../parts/ticket";
import { Button, Choice, Page, styles, Txt, useIsWide } from "../parts/ui";
import { Welcome } from "../parts/welcome";
import { useStore } from "../store";
import { useTheme } from "../theme";

export default function Home() {
  const { me } = useStore();
  return me === undefined ? null : me === null ? <Welcome /> : <Jobs />;
}

function Jobs() {
  const theme = useTheme();
  const router = useRouter();
  const isWide = useIsWide();
  const { me, jobs, members } = useStore();
  const [isDone, setIsDone] = useState(false);
  const [chosen, setChosen] = useState<string | null>(null);
  const today = dayOf(new Date());
  const isManager = me?.role === "Manager";
  const isOver = ({ status }: Job) => status === "Done" || status === "Cancelled";
  const shown = isDone ? jobs.filter(isOver).toReversed() : jobs.filter((job) => !isOver(job));
  const todays = jobs.filter((job) => !isOver(job) && job.plannedFor <= today).length;
  const groups = Map.groupBy(shown, ({ plannedFor }) => !isDone && plannedFor < today ? "late" : plannedFor);
  const current = isWide ? jobs.find(({ id }) => id === chosen) ?? shown[0] : undefined;

  const list = (
    <>
      <View style={[styles.row, { justifyContent: "space-between" }]}>
        <View role="radiogroup" aria-label="Which jobs" style={styles.row}><Choice label="To do" isChosen={!isDone} onPress={() => setIsDone(false)} /><Choice label="Done" isChosen={isDone} onPress={() => setIsDone(true)} /></View>
        {isManager && <Button small tone="dark" label="New job" onPress={() => router.push("/job/edit")} />}
      </View>
      {shown.length === 0 && <Txt>{isDone ? "Nothing is finished yet." : isManager ? "No open jobs. Write the first one with “New job”." : "No jobs for you. When the office gives you one, it appears here."}</Txt>}
      {[...groups].map(([day, all]) => <View key={day} style={{ gap: 10 }}><Txt kind="sign" level={2} color={day === "late" ? theme.bad : theme.ink}>{day === "late" ? "Not done in time" : dayName(day, today)}</Txt>
        {all.map((job) => <Ticket key={job.id} job={job} who={isManager ? members.find(({ id }) => id === job.memberId)?.name ?? null : undefined} isChosen={current?.id === job.id} onPress={() => isWide ? setChosen(job.id) : router.push({ pathname: "/job/[id]", params: { id: job.id } })} />)}</View>)}
    </>
  );
  const head = <><Txt kind="strong" color={theme.black}>{me?.team}</Txt><Txt kind="title" level={1} color={theme.black}>{weekday(today)}, {longDay(today)}</Txt><Txt color={theme.black}>{todays === 0 ? "Nothing left for today" : `${todays} ${todays === 1 ? "job" : "jobs"} for today`}{isManager && jobs.some((job) => job.status === "Open" && !job.memberId && job.plannedFor <= addDays(today, 7)) ? ", and one or more without a worker" : ""}</Txt></>;

  if (!isWide) return <Page title="Jobs" head={head} bar={<SyncBar />} footer={<Tabs />}>{list}</Page>;
  return (
    <View style={{ flex: 1, flexDirection: "row", backgroundColor: theme.page }}>
      <View style={{ width: 470, borderRightWidth: 2, borderColor: theme.ink }}><Page title="Jobs" head={head} bar={<SyncBar />} footer={<Tabs />}>{list}</Page></View>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 36 }} role="region" aria-label="The chosen job" tabIndex={0}>{current && <View style={{ maxWidth: 720, gap: 22 }}><View style={{ gap: 4 }}><Txt kind="strong">{dayName(current.plannedFor, today)}</Txt><Txt kind="title" level={2}>{current.title}</Txt><Txt>Job {current.number} for {current.customer}</Txt></View><JobView key={current.id} job={current} /></View>}</ScrollView>
    </View>
  );
}

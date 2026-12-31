import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import Download from "lucide-react-native/icons/download";
import Plus from "lucide-react-native/icons/plus";
import { useState } from "react";
import { View } from "react-native";
import { dayName, dayOf } from "../core/days";
import { attention, isOver, jobsAsCsv } from "../core/insight";
import { JobCard } from "../parts/job-card";
import { Shell } from "../parts/shell";
import { Button, Choice, Field, styles, Txt } from "../parts/ui";
import { saveFile } from "../platform/share";
import { useStore } from "../store";
import { useTheme } from "../theme";

const views = [["open", "To do"], ["look", "Needs a look"], ["done", "Done"], ["all", "All"]] as const;
export default function Jobs() {
  const theme = useTheme();
  const router = useRouter();
  const { view: asked } = useLocalSearchParams<{ view?: string }>();
  const { me, jobs, members } = useStore();
  const [text, setText] = useState("");
  const [most, setMost] = useState(40);
  if (me === undefined) return null;
  if (me?.role !== "Manager") return <Redirect href="/" />;
  const view = views.find(([one]) => one === asked)?.[0] ?? "open";
  const today = dayOf(new Date());
  const look = new Map(attention(jobs, new Date()).map(({ job, why }) => [job.id, why]));
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  const name = (id: string | null) => members.find((one) => one.id === id)?.name ?? null;
  const found = jobs.filter((job) => (view === "all" || (view === "open" ? !isOver(job) : view === "done" ? isOver(job) : look.has(job.id))) && words.every((word) => `${job.number} ${job.title} ${job.customer} ${job.address} ${name(job.memberId) ?? ""}`.toLowerCase().includes(word)));
  const sorted = view === "open" || view === "look" ? found : found.toReversed();
  const groups = Map.groupBy(sorted.slice(0, most), (job) => job.isRequest ? "request" : !isOver(job) && job.plannedFor < today ? "late" : job.plannedFor);
  return (
    <Shell title="Jobs" actions={<><Button small label="New job" icon={(color) => <Plus color={color} size={19} strokeWidth={2.6} />} onPress={() => router.push("/job/edit")} /><Button small tone="soft" icon={(color) => <Download color={color} size={18} />} label="Save as a table" disabled={found.length === 0} onPress={() => void saveFile(`jobs-${today}.csv`, jobsAsCsv(found, members))} /></>}>
      <Field label="Search jobs" isHidden placeholder="Search for a customer, a street, a worker …" value={text} onChangeText={setText} maxLength={100} autoCorrect={false} />
      <View role="radiogroup" aria-label="Which jobs" style={styles.row}>{views.map(([one, label]) => <Choice key={one} label={one === "look" ? `${label} (${look.size})` : label} isChosen={view === one} onPress={() => router.setParams({ view: one })} />)}</View>
      {found.length === 0 && <Txt>{words.length ? "No job has these words." : view === "done" ? "Nothing is finished yet." : view === "look" ? "Everything is planned well." : "No open jobs. Write the first one with “New job”."}</Txt>}
      {[...groups].map(([day, all]) => <View key={day} style={{ gap: 10 }}><Txt kind="head" level={2} color={day === "late" ? theme.bad : theme.ink}>{day === "late" ? "Not done in time" : day === "request" ? "New requests" : dayName(day, today)}</Txt>{all.map((job) => <JobCard key={job.id} hasDay={day === "late" || day === "request"} job={job} who={job.isRequest ? undefined : name(job.memberId)} note={job.isRequest ? undefined : look.get(job.id)} />)}</View>)}
      {found.length > most && <Button small tone="soft" label="Show more" onPress={() => setMost(most + 60)} style={{ alignSelf: "center" }} />}
    </Shell>
  );
}

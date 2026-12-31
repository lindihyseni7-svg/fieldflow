import Check from "lucide-react-native/icons/check";
import CircleMinus from "lucide-react-native/icons/circle-minus";
import Sparkles from "lucide-react-native/icons/sparkles";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { adviceFor } from "../core/advice";
import { addDays, clock, dayName, dayOf, readTime } from "../core/days";
import { hoursText } from "../core/insight";
import type { Job } from "../core/types";
import { useStore } from "../store";
import { useTheme } from "../theme";
import { Badge, Button, Choice, Face, Field, styles, Tap, Txt, Wrong } from "./ui";
import { useRun } from "./use-run";

/** Chooses day, time and person for a job. The app recommends somebody and says why, and the office decides. */
export function Assign({ job, onDone }: { job: Job; onDone?: () => void }) {
  const theme = useTheme();
  const { jobs, members, ask } = useStore();
  const { busy, problem, setProblem, run } = useRun();
  const [day, setDay] = useState(job.plannedFor);
  const [time, setTime] = useState(clock(job.plannedTime) === "–" ? "" : clock(job.plannedTime));
  const [isAll, setIsAll] = useState(false);
  const now = new Date();
  const today = dayOf(now);
  const read = time.trim() ? readTime(time) : null;
  const advice = adviceFor({ ...job, plannedFor: day, plannedTime: read ? `${read}:00` : null }, jobs, members, now);
  const shown = isAll ? advice : advice.slice(0, 3);
  const days = [...new Set([job.plannedFor < today ? today : job.plannedFor, ...Array.from({ length: 8 }, (_, index) => addDays(today, index))])].sort();
  const give = (memberId: string | null, name: string) => {
    if (time.trim() && !read) { setProblem("Write the time like 8:30."); return; }
    void run(name, () => ask("POST", `/jobs/${job.id}/move`, { plannedFor: day, plannedTime: read ? `${read}:00` : null, memberId })).then((isDone) => { if (isDone) onDone?.(); });
  };
  return (
    <View style={{ gap: 14 }}>
      <ScrollView horizontal role="radiogroup" aria-label="Day" contentContainerStyle={{ gap: 8, paddingBottom: 6 }}>{days.map((one) => <Choice key={one} label={dayName(one, today)} isChosen={one === day} onPress={() => setDay(one)} />)}</ScrollView>
      <View style={[styles.row, { alignItems: "flex-end" }]}><View style={{ width: 120 }}><Field label="Time" value={time} onChangeText={setTime} maxLength={5} placeholder="8:30" /></View><Txt kind="small" color={theme.quiet} style={{ paddingBottom: 15 }}>Takes about {hoursText(job.minutes)}</Txt></View>
      <View style={{ gap: 10 }}>
        <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}><Sparkles size={18} color={theme.accent} /><Txt kind="smallStrong" color={theme.accent}>Who fits best</Txt></View>
        {shown.map(({ member, isPossible, reasons }, index) => (
          <View key={member.id} style={{ borderRadius: 18, borderWidth: 1.5, borderColor: index === 0 && isPossible ? theme.blue : theme.line, padding: 14, gap: 10 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}><Face name={member.name} /><View style={{ flex: 1, gap: 3 }}><Txt kind="strong">{member.name}</Txt>{index === 0 && isPossible && <Badge label="Best fit" tone="blue" />}{member.id === job.memberId && <Badge label="Has the job now" />}</View>{isPossible && <Button small tone={index === 0 ? "main" : "soft"} label={member.id === job.memberId ? "Save" : "Give the job"} isBusy={busy === member.id} onPress={() => give(member.id, member.id)} />}</View>
            <View style={{ gap: 4 }}>{reasons.map(({ isGood, text }) => <View key={text} style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>{isGood ? <Check size={16} color={theme.good} strokeWidth={3} /> : <CircleMinus size={16} color={theme.bad} />}<Txt kind="small" style={{ flex: 1 }}>{text}</Txt></View>)}</View>
          </View>
        ))}
        {advice.length === 0 && <Txt>There are no workers in the team yet. Invite somebody in “Team”.</Txt>}
        <View style={styles.row}>{advice.length > 3 && <Tap role="button" onPress={() => setIsAll(!isAll)} style={{ minHeight: 44, justifyContent: "center", paddingRight: 12 }}><Txt kind="smallStrong" color={theme.accent}>{isAll ? "Show less" : `Show all ${advice.length}`}</Txt></Tap>}<Button small tone="soft" label={job.memberId ? "Take it back, nobody yet" : "Save only the day"} isBusy={busy === "nobody"} onPress={() => give(null, "nobody")} /></View>
        <Txt kind="small" color={theme.quiet}>Drive times are a guess from the distance on the map.</Txt>
      </View>
      <Wrong>{problem}</Wrong>
    </View>
  );
}

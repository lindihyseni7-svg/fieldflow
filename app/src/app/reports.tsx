import { Redirect } from "expo-router";
import Download from "lucide-react-native/icons/download";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { addDays, dayOf, longDay, shortDay } from "../core/days";
import { hoursText, isOver, jobsAsCsv } from "../core/insight";
import { statsOf } from "../core/stats";
import { Shell } from "../parts/shell";
import { Button, Card, Choice, Face, styles, Tap, Txt, useIsWide } from "../parts/ui";
import { saveFile } from "../platform/share";
import { useStore } from "../store";
import { useTheme } from "../theme";

const percent = (part: number | null) => part === null ? "–" : `${Math.round(part * 100)}%`;
const minutes = (value: number | null) => value === null ? "–" : hoursText(Math.round(value));
export default function Reports() {
  const theme = useTheme();
  const isWide = useIsWide();
  const { me, jobs, members } = useStore();
  const [span, setSpan] = useState(7);
  const [shown, setShown] = useState<string | null>(null);
  if (me === undefined) return null;
  if (me?.role !== "Manager") return <Redirect href="/" />;
  const today = dayOf(new Date()), from = addDays(today, 1 - span);
  const stats = statsOf(jobs, from, today), before = statsOf(jobs, addDays(from, -span), addDays(from, -1));
  const late = jobs.filter((job) => !isOver(job) && job.plannedFor < today).length;
  const size = span === 7 ? 1 : span === 28 ? 7 : 14;
  const bars = Array.from({ length: span / size }, (_, index) => { const start = addDays(from, index * size), end = addDays(start, size - 1); return { start, label: size === 1 ? shortDay(start) : `${longDay(start)} to ${longDay(end)}`, short: size === 1 ? shortDay(start) : `${Number(start.slice(8))}.${Number(start.slice(5, 7))}.`, count: stats.jobs.filter(({ doneAt }) => { const day = dayOf(new Date(doneAt!)); return day >= start && day <= end; }).length }; });
  const most = Math.max(1, ...bars.map(({ count }) => count));
  const facts = [
    ["Jobs done", `${stats.done}`, before.done ? `${before.done} in the time before` : "Finished in this time"], ["On time", percent(stats.onTime), "There at most 15 minutes after the plan"], ["Done the first time", percent(stats.once), "Nobody had to open it again"], ["Time for a job", minutes(stats.minutes), "From start to finish"],
    ["Time on the way", minutes(stats.travel), "From leaving to arriving"], ["Stars", stats.stars === null ? "–" : stats.stars.toFixed(1), "Of 5, from customers"], ["Not done in time", `${late}`, "Open now, planned for a day before"],
  ] as const;
  return (
    <Shell title="Reports" lead={`${longDay(from)} to ${longDay(today)}`} actions={<Button small tone="soft" icon={(color) => <Download color={color} size={18} />} label="Save as a table" disabled={stats.done === 0} onPress={() => void saveFile(`report-${from}-${today}.csv`, jobsAsCsv(stats.jobs, members))} />}>
      <View role="radiogroup" aria-label="How long" style={styles.row}>{([[7, "7 days"], [28, "4 weeks"], [56, "8 weeks"]] as const).map(([days, label]) => <Choice key={days} label={label} isChosen={span === days} onPress={() => { setSpan(days); setShown(null); }} />)}</View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 14 }}>{facts.map(([name, value, note]) => <View key={name} style={{ flexGrow: 1, flexBasis: isWide ? 190 : 150, backgroundColor: theme.paper, borderRadius: 22, padding: 18, gap: 3 }}><Txt kind="smallStrong" color={theme.quiet}>{name}</Txt><Txt kind="title">{value}</Txt><Txt kind="small" color={theme.quiet} style={{ fontSize: 14, lineHeight: 18 }}>{note}</Txt></View>)}</View>
      <Card title={size === 1 ? "Jobs done each day" : `Jobs done in ${size === 7 ? "a week" : "two weeks"}`}>
        <View style={{ flexDirection: "row", gap: 10, height: 190, alignItems: "flex-end" }}>{bars.map(({ start, label, short, count }) => <Tap key={start} role="img" aria-label={`${label}: ${count}`} onHoverIn={() => setShown(`${label}: ${count} ${count === 1 ? "job" : "jobs"}`)} onHoverOut={() => setShown(null)} onPress={() => setShown(`${label}: ${count} ${count === 1 ? "job" : "jobs"}`)} style={{ flex: 1, height: "100%", justifyContent: "flex-end", alignItems: "center", gap: 6 }}><Txt kind="smallStrong">{count || ""}</Txt><View style={{ width: "100%", maxWidth: 46, height: Math.max(3, (count / most) * 130), backgroundColor: count ? theme.blue : theme.line, borderTopLeftRadius: 6, borderTopRightRadius: 6 }} /><Txt kind="small" color={theme.quiet} numberOfLines={isWide ? 1 : 2} style={{ fontSize: 13, lineHeight: 17, textAlign: "center", height: isWide ? 17 : 34 }}>{short}</Txt></Tap>)}</View>
        <Txt kind="small" color={theme.quiet} style={{ minHeight: 21 }}>{shown ?? ""}</Txt>
      </Card>
      <Card title="Each person">
        <ScrollView horizontal contentContainerStyle={{ flexGrow: 1 }} tabIndex={0} role="region" aria-label="Table with each person"><View role="table" aria-label="Each person" style={{ flexGrow: 1, minWidth: 700 }}>
          <View role="row" style={{ flexDirection: "row", paddingBottom: 8 }}>{["Name", "Done", "On time", "At customers", "On the way", "Stars"].map((name, index) => <View key={name} role="columnheader" style={{ flex: index ? 1 : 2.4 }}><Txt kind="smallStrong" color={theme.quiet}>{name}</Txt></View>)}</View>
          {members.filter(({ role }) => role === "Worker").map(({ id, name }) => { const own = statsOf(jobs.filter(({ memberId }) => memberId === id), from, today); const all = own.minutes === null ? null : own.minutes * own.done; return <View key={id} role="row" style={{ flexDirection: "row", alignItems: "center", borderTopWidth: 1, borderColor: theme.line, minHeight: 58 }}><View role="cell" style={{ flex: 2.4, flexDirection: "row", gap: 10, alignItems: "center" }}><Face name={name} size={36} /><Txt kind="strong">{name}</Txt></View>{[`${own.done}`, percent(own.onTime), minutes(all), minutes(own.travel), own.stars === null ? "–" : own.stars.toFixed(1)].map((value, index) => <View key={index} role="cell" style={{ flex: 1 }}><Txt>{value}</Txt></View>)}</View>; })}
        </View></ScrollView>
      </Card>
      <Txt kind="small" color={theme.quiet}>A line “–” means that there is nothing to count yet.{me.isDemo ? " These numbers come from the made-up jobs of the demo." : ""}</Txt>
    </Shell>
  );
}

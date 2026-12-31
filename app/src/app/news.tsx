import { Redirect, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { ago } from "../core/days";
import { newsOf, wordsFor } from "../core/news";
import { Rise } from "../parts/motion";
import { Shell } from "../parts/shell";
import { Badge, Face, Tap, Txt } from "../parts/ui";
import { useStore } from "../store";
import { useTheme } from "../theme";

export default function News() {
  const theme = useTheme();
  const router = useRouter();
  const { me, jobs, seenUntil, markSeen } = useStore();
  // What was new when the page was opened stays marked while somebody reads it.
  const [before] = useState(seenUntil);
  useEffect(() => { if (me) markSeen(); }, [me, markSeen]);
  if (me === undefined) return null;
  if (me === null) return <Redirect href="/" />;
  const all = newsOf(jobs, me);
  return (
    <Shell isBack title="News" width={760}>
      {all.length === 0 && <Txt>Nothing yet. {me.role === "Manager" ? "When somebody arrives, finishes, asks or writes, you see it here." : "When the office gives you a job or changes one, you see it here."}</Txt>}
      <View style={{ gap: 10 }}>{all.map(({ job, event }, index) => <Rise key={event.id} delay={Math.min(index, 8) * 40}><Tap lift role="link" onPress={() => router.push({ pathname: "/job/[id]", params: { id: job.id } })} style={{ backgroundColor: theme.paper, borderRadius: 20, padding: 15, flexDirection: "row", gap: 14, alignItems: "center" }}><Face name={event.by} /><View style={{ flex: 1 }}><Txt><Txt kind="strong">{event.by}</Txt> {wordsFor(event)}</Txt><Txt kind="small" color={theme.quiet}>{job.title}, {ago(event.at, new Date())}</Txt></View>{event.at > before && <Badge label="New" tone="sun" />}</Tap></Rise>)}</View>
    </Shell>
  );
}

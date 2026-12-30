import { Pressable, View } from "react-native";
import { clock } from "../core/days";
import type { Job } from "../core/types";
import { useTheme } from "../theme";
import { Stripes, Txt } from "./ui";

/** One job in the list. The time stands in black on the left, as on a ticket. */
export function Ticket({ job, who, isChosen = false, onPress }: { job: Job; who?: string | null; isChosen?: boolean; onPress?: () => void }) {
  const theme = useTheme();
  const isOver = job.status === "Done" || job.status === "Cancelled";
  const word = { Open: null, Started: "Working now", Done: "Done", Cancelled: "Cancelled" }[job.status];
  return (
    <Pressable role={onPress ? "link" : undefined} disabled={!onPress} onPress={onPress} aria-current={isChosen ? "true" : undefined}
      style={({ pressed }) => ({ backgroundColor: theme.paper, borderRadius: 4, overflow: "hidden", opacity: pressed ? 0.8 : 1, borderWidth: 3, borderColor: isChosen ? theme.orange : theme.paper })}>
      {job.status === "Started" && <Stripes />}
      <View style={{ flexDirection: "row" }}>
        <View style={{ width: 88, backgroundColor: isOver ? theme.line : theme.black, alignItems: "center", justifyContent: "center", paddingVertical: 14 }}><Txt kind="sign" color={isOver ? theme.ink : "#ffffff"} style={{ fontSize: 30, lineHeight: 32 }}>{clock(job.plannedTime)}</Txt></View>
        <View style={{ flex: 1, paddingVertical: 12, paddingHorizontal: 14, gap: 2 }}>
          <Txt kind="sign" style={job.status === "Cancelled" ? { textDecorationLine: "line-through" } : undefined}>{job.title}</Txt>
          <Txt kind="small" color={theme.quiet}>{job.customer}, {job.address}</Txt>
          {(word || who !== undefined) && <Txt kind="small" style={{ fontFamily: "Barlow-Bold" }} color={job.status === "Done" ? theme.good : job.status === "Cancelled" ? theme.bad : theme.ink}>{[word, who === undefined ? null : who ?? "Nobody has this job yet"].filter(Boolean).join(", ")}</Txt>}
        </View>
      </View>
    </Pressable>
  );
}

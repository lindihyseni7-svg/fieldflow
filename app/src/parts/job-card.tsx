import CircleAlert from "lucide-react-native/icons/circle-alert";
import { useRouter } from "expo-router";
import { View } from "react-native";
import { clock, shortDay } from "../core/days";
import type { Job } from "../core/types";
import { useTheme } from "../theme";
import { Badge, Status, Tap, Txt, TypeIcon } from "./ui";

/** One job in a list. Pressing it opens the job. */
export function JobCard({ job, who, note, hasDay }: { job: Job; who?: string | null; note?: string; hasDay?: boolean }) {
  const theme = useTheme();
  const router = useRouter();
  const isOver = job.status === "Done" || job.status === "Cancelled";
  return (
    <Tap lift role="link" onPress={() => router.push({ pathname: "/job/[id]", params: { id: job.id } })} style={{ backgroundColor: theme.paper, borderRadius: 20, padding: 15, flexDirection: "row", gap: 14, alignItems: "center" }}>
      <TypeIcon type={job.type} />
      <View style={{ flex: 1, gap: 2 }}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>{(hasDay || job.plannedTime) && <Txt kind="smallStrong" color={theme.accent}>{[hasDay && shortDay(job.plannedFor), job.plannedTime && clock(job.plannedTime)].filter(Boolean).join(", ")}</Txt>}{(who !== undefined || job.status !== "Open" || job.leftAt || job.waitsFor) && <Status job={job} />}{job.isUrgent && !isOver && <Badge label="Urgent" tone="bad" icon={<CircleAlert size={14} color={theme.bad} />} />}</View>
        <Txt kind="strong">{job.title}</Txt>
        <Txt kind="small" color={theme.quiet}>{job.customer}, {job.address}</Txt>
        {who !== undefined && <Txt kind="small" color={who ? theme.quiet : theme.bad}>{who ?? "Nobody has this job yet"}</Txt>}
        {note && note !== "Nobody has this job yet" && !note.startsWith("Waits") && <Txt kind="smallStrong" color={theme.bad}>{note}</Txt>}
      </View>
    </Tap>
  );
}

import { Redirect, useRouter } from "expo-router";
import Boxes from "lucide-react-native/icons/boxes";
import ChartColumn from "lucide-react-native/icons/chart-column";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import Users from "lucide-react-native/icons/users";
import { useState } from "react";
import { View } from "react-native";
import { ago } from "../core/days";
import type { ActionKind } from "../core/types";
import { Shell } from "../parts/shell";
import { Badge, Button, Card, Face, styles, Tap, Txt, useIsWide, Wrong } from "../parts/ui";
import { useRun } from "../parts/use-run";
import { useStore } from "../store";
import { useTheme } from "../theme";

const names: Record<ActionKind, string> = { Accept: "Job accepted", Leave: "On the way", Arrive: "Arrived", Start: "Work started", Wait: "Waiting", Note: "Note", Answer: "Message to the customer", Check: "Point ticked", Photo: "Photo", Material: "Material", Finish: "Job finished" };
export default function MePage() {
  const theme = useTheme();
  const router = useRouter();
  const isWide = useIsWide();
  const { me, waiting, jobs, isOffline, sync, signIn, signOut, ask } = useStore();
  const { busy, problem, run } = useRun();
  const [asks, setAsks] = useState(false);
  if (me === undefined) return null;
  if (me === null) return <Redirect href="/" />;
  const isManager = me.role === "Manager";
  return (
    <Shell title={me.name} width={760} kicker={me.team} lead={`${isManager ? "Office" : "Worker"}${me.isDemo ? " in the demo" : `, ${me.email}`}`}>
      <Wrong>{problem}</Wrong>
      {me.isDemo && <Card color={theme.sunSoft} title="Look at the other side"><View style={{ flexDirection: "row", gap: 14, alignItems: "center" }}><Face name={isManager ? "Driton Berisha" : "Mira Hoti"} size={52} /><Txt style={{ flex: 1 }}>{isManager ? "See the same jobs on the phone of Driton." : "See how your work arrives in the office of Mira."}</Txt></View><Button label={`Go on as the ${isManager ? "worker" : "office"}`} isBusy={busy === "switch"} onPress={() => void run("switch", async () => { await signIn("demo/switch"); router.replace("/"); })} /></Card>}
      {isManager && !isWide && <Card style={{ paddingVertical: 8 }}>{([["/devices", "Devices", Boxes], ["/team", "Team", Users], ["/reports", "Reports", ChartColumn]] as const).map(([to, label, Icon]) => <Tap key={to} role="link" onPress={() => router.push(to)} style={{ flexDirection: "row", gap: 14, alignItems: "center", minHeight: 54 }}><Icon color={theme.accent} size={23} /><Txt kind="strong" style={{ flex: 1 }}>{label}</Txt><ChevronRight color={theme.quiet} /></Tap>)}</Card>}
      <Card title="On this phone" action={waiting.length === 0 && !isOffline ? <Badge label="All is sent" tone="good" /> : <Badge label={`${waiting.length} waiting`} tone="sun" />}>
        <Txt color={theme.quiet}>{waiting.length === 0 ? "Everything that you do without a signal waits here, also when the phone is switched off." : "This goes to the office as soon as there is a signal. Each entry has its own number, so nothing counts twice."}</Txt>
        {waiting.slice(0, 12).map(({ id, kind, at, jobId }) => <View key={id} style={{ flexDirection: "row", gap: 12, borderTopWidth: 1, borderColor: theme.line, paddingTop: 10 }}><View style={{ flex: 1 }}><Txt kind="strong">{names[kind]}</Txt><Txt kind="small" color={theme.quiet}>{jobs.find((job) => job.id === jobId)?.title ?? "A job"}</Txt></View><Txt kind="small" color={theme.quiet}>{ago(at, new Date())}</Txt></View>)}
        {waiting.length > 12 && <Txt kind="small">And {waiting.length - 12} more.</Txt>}
        {(waiting.length > 0 || isOffline) && <Button small tone="soft" label="Try it now" isBusy={busy === "sync"} onPress={() => void run("sync", sync)} style={{ alignSelf: "flex-start" }} />}
      </Card>
      <Card title="Your place"><Txt>Your place is saved when you leave, arrive, start and finish, if you allow it. The office can follow you only between “I’m on my way” and “I’m here”, and only if you switch it on in the job. Nobody keeps the way that you drove.</Txt></Card>
      <Card title="Account">
        {waiting.length > 0 && <Txt>Some entries are not at the office yet. They stay on this phone until you sign in again.</Txt>}
        <Button small tone="soft" label="Sign out" isBusy={busy === "out"} onPress={() => void run("out", signOut)} style={{ alignSelf: "flex-start" }} />
        <Txt kind="small" color={theme.quiet}>{isManager ? "Deleting the account deletes the whole team with all jobs, photos and reports." : "If you delete your account, your name disappears from the jobs. The work itself stays with the office."}</Txt>
        {asks ? <View style={styles.row}><Button small tone="bad" label="Yes, delete it" isBusy={busy === "delete"} onPress={() => void run("delete", () => ask("DELETE", "/account"))} /><Button small tone="soft" label="Keep it" onPress={() => setAsks(false)} /></View> : <Button small tone="bad" label="Delete the account" onPress={() => setAsks(true)} style={{ alignSelf: "flex-start" }} />}
      </Card>
    </Shell>
  );
}

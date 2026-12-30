import { useRouter } from "expo-router";
import CloudOff from "lucide-react-native/icons/cloud-off";
import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Problem } from "../api";
import type { Job, Role } from "../core/types";
import { linkTo } from "../platform/link";
import { useStore } from "../store";
import { useTheme } from "../theme";
import { Ticket } from "./ticket";
import { Button, Stripes, Txt, useIsWide, useTitle, Wrong } from "./ui";

const example = (id: string, plannedTime: string, title: string, customer: string, address: string, status: Job["status"]): Job => ({ id, plannedTime, title, customer, address, status, number: 1, memberId: null, phone: null, details: null, plannedFor: "2027-01-01", checklist: [], startedAt: null, doneAt: null, summary: null, signedBy: null, signature: null, report: null, events: [], photos: [] });
const day = [example("1", "08:30", "Radiator stays cold", "Drita Berisha", "Rr. Garibaldi 21", "Done"), example("2", "11:00", "Install a water heater", "Café Dodona", "Rr. Fehmi Agani 8", "Started"), example("3", "14:30", "Blocked drain", "Fatos Hoxha", "Rr. Rexhep Luci 5", "Open")];
const facts = [["In the cellar", "Start, tick, write and take photos without a signal. The phone sends everything when it is back."], ["At the door", "The customer signs with a finger and gets a report with photos and times."], ["In the office", "You see who works where, and who still has time for one more job."]];

export function Welcome() {
  const theme = useTheme();
  const router = useRouter();
  const isWide = useIsWide();
  const { top, bottom } = useSafeAreaInsets();
  const { signIn } = useStore();
  const [busy, setBusy] = useState<Role | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  useTitle("Jobs for people who work outside");
  const demo = async (role: Role) => { setBusy(role); setProblem(null); try { await signIn("demo", { role }); } catch (wrong) { setProblem(wrong instanceof Problem ? wrong.message : "That did not work."); setBusy(null); } };
  const go = (mode: string) => router.push({ pathname: "/sign-in", params: { mode } });
  const center = { width: "100%", maxWidth: 1180, alignSelf: "center", paddingHorizontal: 20 } as const;
  return (
    <ScrollView style={{ flex: 1, backgroundColor: theme.page }} contentContainerStyle={{ flexGrow: 1, paddingBottom: bottom }}>
      <View style={{ backgroundColor: theme.orange, paddingTop: top }}>
        <View style={[center, { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 14 }]}><Txt kind="sign" color={theme.black} style={{ fontSize: 28, lineHeight: 32 }}>FieldFlow</Txt><Pressable role="link" onPress={() => go("login")} style={{ paddingVertical: 10 }}><Txt kind="strong" color={theme.black} style={{ textDecorationLine: "underline" }}>Sign in</Txt></Pressable></View>
        <View role="main" style={[center, { flexDirection: isWide ? "row" : "column", gap: isWide ? 60 : 34, paddingTop: isWide ? 40 : 14, alignItems: isWide ? "center" : "stretch" }]}>
          <View style={{ flex: isWide ? 1 : undefined, gap: 20, paddingBottom: isWide ? 56 : 0 }}>
            <Txt kind="giant" level={1} color={theme.black} style={isWide ? { fontSize: 92, lineHeight: 86 } : undefined}>The job list that also works in the cellar</Txt>
            <Txt color={theme.black} style={{ fontSize: 20, lineHeight: 29, maxWidth: 520 }}>For plumbers, electricians and everybody else who works where the signal ends. The office plans, the phone remembers.</Txt>
            <View style={{ flexDirection: isWide ? "row" : "column", gap: 12 }}><Button tone="dark" label="Try it as a worker" isBusy={busy === "Worker"} disabled={busy === "Manager"} onPress={() => void demo("Worker")} /><Button tone="dark" label="Try it as the office" isBusy={busy === "Manager"} disabled={busy === "Worker"} onPress={() => void demo("Manager")} /></View>
            {problem ? <View style={{ backgroundColor: theme.paper, padding: 12 }}><Wrong>{problem}</Wrong></View> : <Txt kind="small" color={theme.black}>With a made-up company that is deleted after a day. No email needed.</Txt>}
          </View>
          <View style={{ width: isWide ? 430 : "100%", maxWidth: 430, alignSelf: "center", backgroundColor: theme.page, borderWidth: 10, borderBottomWidth: 0, borderColor: theme.black, borderTopLeftRadius: 34, borderTopRightRadius: 34, overflow: "hidden" }}>
            <View style={{ backgroundColor: theme.black, flexDirection: "row", gap: 10, padding: 14, paddingTop: 8 }}><CloudOff color="#ffffff" size={20} /><Txt kind="small" color="#ffffff">No connection. 3 entries wait on this phone.</Txt></View>
            <View style={{ padding: 14, gap: 10 }}><Txt kind="sign">An example day</Txt>{day.map((job) => <Ticket key={job.id} job={job} />)}</View>
          </View>
        </View>
      </View>
      <Stripes height={18} />
      <View style={[center, { flexDirection: isWide ? "row" : "column", gap: isWide ? 48 : 26, paddingVertical: 44 }]}>{facts.map(([title, text]) => <View key={title} style={{ flex: isWide ? 1 : undefined, gap: 6 }}><Txt kind="title" level={2}>{title}</Txt><Txt>{text}</Txt></View>)}</View>
      <View style={[center, { flexDirection: isWide ? "row" : "column", gap: 12, paddingBottom: 44 }]}><Button label="Create a team" onPress={() => go("team")} /><Button tone="line" label="Join a team with a code" onPress={() => go("join")} /></View>
      <View style={{ marginTop: "auto", borderTopWidth: 2, borderColor: theme.ink }}><View style={[center, { paddingVertical: 14, flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 8 }]}><Txt kind="small">Built by <Txt kind="small" style={{ textDecorationLine: "underline" }} {...linkTo("https://arlindhyseni.online")}>Arlind Hyseni</Txt></Txt></View></View>
    </ScrollView>
  );
}

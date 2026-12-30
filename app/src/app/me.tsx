import { Redirect } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { Problem } from "../api";
import { SyncBar, Tabs } from "../parts/frame";
import { Button, Page, Txt, Wrong } from "../parts/ui";
import { useStore } from "../store";
import { useTheme } from "../theme";

export default function MePage() {
  const theme = useTheme();
  const { me, waiting, signIn, signOut, ask } = useStore();
  const [busy, setBusy] = useState<string | null>(null);
  const [asks, setAsks] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  if (me === undefined) return null;
  if (me === null) return <Redirect href="/" />;
  const run = async (name: string, work: () => Promise<unknown>) => { setBusy(name); setProblem(null); try { await work(); } catch (wrong) { setProblem(wrong instanceof Problem ? wrong.message : "That did not work."); } finally { setBusy(null); } };
  const other = me.role === "Manager" ? "worker" : "office";
  return (
    <Page title="Me" bar={<SyncBar />} footer={<Tabs />} head={<><Txt kind="strong" color={theme.black}>{me.team}</Txt><Txt kind="title" level={1} color={theme.black}>{me.name}</Txt><Txt color={theme.black}>{me.role === "Manager" ? "Office" : "Worker"}{me.isDemo ? " in the demo" : `, ${me.email}`}</Txt></>}>
      <Wrong>{problem}</Wrong>
      {me.isDemo && <View style={{ backgroundColor: theme.paper, borderRadius: 4, padding: 16, gap: 12 }}><Txt kind="sign" level={2}>Look at the other side</Txt><Txt>{me.role === "Manager" ? "See the same jobs on the phone of Driton." : "See how your work arrives in the office."}</Txt><Button label={`Go on as the ${other}`} isBusy={busy === "switch"} onPress={() => void run("switch", () => signIn("demo/switch"))} /></View>}
      <View style={{ gap: 10 }}>
        {waiting > 0 && <Txt>Some entries are not at the office yet. They stay on this phone until you sign in again.</Txt>}
        <Button tone="line" label="Sign out" isBusy={busy === "out"} onPress={() => void run("out", signOut)} />
      </View>
      <View style={{ gap: 10 }}>
        <Txt kind="sign" level={2}>Delete the account</Txt>
        <Txt>{me.role === "Manager" ? "This deletes the whole team with all jobs, photos and reports." : "Your name disappears from the jobs. The work itself stays with the office."}</Txt>
        {asks ? <View style={{ flexDirection: "row", gap: 10 }}><Button small tone="bad" label="Yes, delete it" isBusy={busy === "delete"} onPress={() => void run("delete", () => ask("DELETE", "/account"))} /><Button small tone="line" label="Keep it" onPress={() => setAsks(false)} /></View> : <Button small tone="bad" label="Delete the account" onPress={() => setAsks(true)} style={{ alignSelf: "flex-start" }} />}
      </View>
    </Page>
  );
}

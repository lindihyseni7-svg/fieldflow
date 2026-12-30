import { Redirect } from "expo-router";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { Problem } from "../api";
import { dayOf } from "../core/days";
import { SyncBar, Tabs } from "../parts/frame";
import { Button, Page, Txt, Wrong } from "../parts/ui";
import { useStore } from "../store";
import { useTheme } from "../theme";

export default function Team() {
  const theme = useTheme();
  const { me, members, jobs, ask } = useStore();
  const [code, setCode] = useState<string | null>(null);
  const [asks, setAsks] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  // The code can be newer than the one from the last sign-in.
  useEffect(() => { void ask<{ code: string }>("GET", "/account/me").then((answer) => setCode(answer.code)).catch(() => undefined); }, [ask]);
  if (me === undefined) return null;
  if (me?.role !== "Manager") return <Redirect href="/" />;
  const today = dayOf(new Date());
  const run = async (work: () => Promise<unknown>) => { setProblem(null); try { await work(); } catch (wrong) { setProblem(wrong instanceof Problem ? wrong.message : "That did not work."); } };
  return (
    <Page title="Team" bar={<SyncBar />} footer={<Tabs />} head={<><Txt kind="strong" color={theme.black}>{me.team}</Txt><Txt kind="title" level={1} color={theme.black}>Your team</Txt></>}>
      <Wrong>{problem}</Wrong>
      {members.map(({ id, name, role }) => {
        const mine = jobs.filter((job) => job.memberId === id && job.plannedFor === today && job.status !== "Cancelled");
        const now = mine.find(({ status }) => status === "Started");
        return (
          <View key={id} style={{ backgroundColor: theme.paper, borderRadius: 4, padding: 16, gap: 8 }}>
            <Txt kind="sign" level={2}>{name}</Txt>
            <Txt color={theme.quiet}>{role === "Manager" ? "Office" : now ? `Works now: ${now.title}` : mine.length === 0 ? "Nothing planned for today" : `${mine.filter(({ status }) => status === "Done").length} of ${mine.length} done today`}</Txt>
            {role === "Worker" && (asks === id
              ? <View style={{ gap: 10 }}><Txt>Remove {name}? Open jobs stay, but without a worker.</Txt><View style={{ flexDirection: "row", gap: 10 }}><Button small tone="bad" label="Remove" onPress={() => void run(async () => { await ask("DELETE", `/team/members/${id}`); setAsks(null); })} /><Button small tone="line" label="Keep" onPress={() => setAsks(null)} /></View></View>
              : <Button small tone="line" label={`Remove ${name}`} onPress={() => setAsks(id)} style={{ alignSelf: "flex-start" }} />)}
          </View>
        );
      })}
      <View style={{ gap: 10 }}>
        <Txt kind="sign" level={2}>Somebody new</Txt>
        {me.isDemo ? <Txt>In a real team, a code stands here. New workers type it when they join. The demo has none.</Txt> : <>
          <Txt>New workers choose “Join a team with a code” and type:</Txt>
          <Txt kind="title" selectable style={{ letterSpacing: 4 }}>{code ?? me.code}</Txt>
          <Button small tone="line" label="Make a new code" onPress={() => void run(async () => setCode((await ask<{ code: string }>("POST", "/team/code")).code))} style={{ alignSelf: "flex-start" }} />
        </>}
      </View>
    </Page>
  );
}

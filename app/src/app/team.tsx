import { Redirect } from "expo-router";
import Link2 from "lucide-react-native/icons/link-2";
import { useEffect, useState } from "react";
import { Platform, View } from "react-native";
import { dayOf, longDay, readDay, weekOf } from "../core/days";
import { hoursOf, hoursText } from "../core/insight";
import type { Job, JobType, Member } from "../core/types";
import { Rise } from "../parts/motion";
import { Shell } from "../parts/shell";
import { Badge, Button, Card, Choice, Face, Field, styles, Txt, typeIcons, typeNames, Wrong } from "../parts/ui";
import { useRun } from "../parts/use-run";
import { shareText } from "../platform/share";
import { useStore } from "../store";
import { useTheme } from "../theme";

export default function Team() {
  const theme = useTheme();
  const { me, members, jobs, ask } = useStore();
  const { busy, problem, run } = useRun();
  const [code, setCode] = useState<string | null>(null);
  const [told, setTold] = useState<string | null>(null);
  // The code can be newer than the one from the last sign-in.
  useEffect(() => { void ask<{ code: string }>("GET", "/account/me").then((answer) => setCode(answer.code)).catch(() => undefined); }, [ask]);
  if (me === undefined) return null;
  if (me?.role !== "Manager") return <Redirect href="/" />;
  const now = code ?? me.code;
  return (
    <Shell title="Team" lead="Skills and tools help the app to recommend the right person for a job.">
      <Wrong>{problem}</Wrong>
      <View style={[styles.row, { gap: 16, alignItems: "stretch" }]}>{members.toSorted((a, b) => a.role.localeCompare(b.role) * -1).map((member, index) => <Rise key={member.id} delay={index * 60} style={{ flexGrow: 1, flexBasis: 330 }}><Person member={member} jobs={jobs} /></Rise>)}</View>
      <Card title="Somebody new" color={theme.sunSoft}>
        {me.isDemo ? <Txt>In a real team, a code stands here. New workers type it when they join. The demo has none.</Txt> : <>
          <Txt>New workers choose “Join a team with a code” and type:</Txt>
          <Txt kind="title" selectable style={{ letterSpacing: 4 }}>{now}</Txt>
          <View style={styles.row}><Button small tone="dark" icon={(color) => <Link2 size={18} color={color} />} label="Send an invitation" onPress={() => void shareText(`${Platform.OS === "web" ? location.origin : ""}/sign-in?mode=join&code=${now}`).then(setTold)} /><Button small tone="soft" label="Make a new code" isBusy={busy === "code"} onPress={() => void run("code", async () => setCode((await ask<{ code: string }>("POST", "/team/code")).code))} /><View role="status">{told && <Txt kind="small">{told}</Txt>}</View></View>
        </>}
      </Card>
    </Shell>
  );
}

function Person({ member, jobs }: { member: Member; jobs: Job[] }) {
  const theme = useTheme();
  const { ask } = useStore();
  const { busy, problem, setProblem, run } = useRun();
  const [form, setForm] = useState<{ skills: JobType[]; tools: string; away: string } | null>(null);
  const [asks, setAsks] = useState(false);
  const { id, name, role, skills, tools, awayUntil } = member;
  const today = dayOf(new Date());
  const mine = jobs.filter((job) => job.memberId === id && job.plannedFor === today && job.status !== "Cancelled");
  const now = mine.find(({ status }) => status === "Started");
  const longest = 300;
  const week = weekOf(today), minutes = hoursOf(jobs, id, week), sum = minutes.reduce((all, one) => all + one, 0);
  const save = async () => {
    const away = form!.away.trim() ? readDay(form!.away) : null;
    if (form!.away.trim() && !away) { setProblem("Write a day like 31.1.2027."); return; }
    if (await run("save", () => ask("PUT", `/team/members/${id}`, { skills: form!.skills, tools: form!.tools.split(","), awayUntil: away }))) setForm(null);
  };
  return (
    <Card style={{ flexGrow: 1 }}>
      <View style={{ flexDirection: "row", gap: 13, alignItems: "center" }}><Face name={name} size={52} /><View style={{ flex: 1 }}><Txt kind="head" level={2}>{name}</Txt><Txt kind="small" color={theme.quiet}>{now ? `Works now: ${now.title}` : mine.length ? `${mine.filter(({ status }) => status === "Done").length} of ${mine.length} done today` : role === "Manager" ? "Office" : "Nothing planned for today"}</Txt></View></View>
      {role === "Worker" && !form && <>
        {awayUntil && awayUntil >= today && <Badge label={`Away until ${longDay(awayUntil)}`} tone="bad" />}
        <View style={styles.row}>{skills.map((skill) => { const Icon = typeIcons[skill]; return <View key={skill} style={{ flexDirection: "row", gap: 6, alignItems: "center", backgroundColor: theme.types[skill][0], borderRadius: 20, paddingHorizontal: 11, paddingVertical: 5 }}><Icon size={15} color={theme.types[skill][1]} /><Txt kind="smallStrong" color={theme.types[skill][1]} style={{ fontSize: 14 }}>{typeNames[skill]}</Txt></View>; })}{tools.map((tool) => <Badge key={tool} label={tool} />)}{skills.length + tools.length === 0 && <Txt kind="small" color={theme.quiet}>No skills in the list yet.</Txt>}</View>
        <View style={{ gap: 8 }}><Txt kind="small" color={theme.quiet}>{sum ? `${hoursText(sum)} at customers this week` : "No finished work this week"}</Txt>
          <View style={{ flexDirection: "row", gap: 6, height: 58, alignItems: "flex-end" }}>{week.map((day, index) => <View key={day} role="img" aria-label={`${longDay(day)}: ${hoursText(minutes[index]!)}`} style={{ flex: 1, alignItems: "center", gap: 3 }}><View style={{ width: "100%", maxWidth: 26, height: Math.max(3, Math.min(1, minutes[index]! / longest) * 36), borderRadius: 4, backgroundColor: minutes[index] ? theme.blue : theme.line }} /><Txt kind="small" color={theme.quiet} style={{ fontSize: 12, lineHeight: 15 }}>{"MTWTFSS"[index]}</Txt></View>)}</View></View>
      </>}
      {form && <View style={{ gap: 14 }}>
        <View style={styles.row}>{(Object.keys(typeNames) as JobType[]).map((skill) => { const has = form.skills.includes(skill); const Icon = typeIcons[skill]; return <Button key={skill} small tone={has ? "blue" : "soft"} icon={(color) => <Icon size={17} color={color} />} label={`${typeNames[skill]}${has ? " ✓" : ""}`} onPress={() => setForm({ ...form, skills: has ? form.skills.filter((one) => one !== skill) : [...form.skills, skill] })} />; })}</View>
        <Field label="Tools in the car" value={form.tools} onChangeText={(next) => setForm({ ...form, tools: next })} maxLength={400} placeholder="Gas meter, pipe press" hint="With a comma between them." />
        <Field label="Away until" value={form.away} onChangeText={(away) => setForm({ ...form, away })} maxLength={10} placeholder="31.1.2027" hint="Empty means: here." />
        <View style={styles.row}><Button small label="Save" isBusy={busy === "save"} onPress={() => void save()} /><Button small tone="soft" label="Close" onPress={() => { setForm(null); setProblem(null); }} /></View>
      </View>}
      <Wrong>{problem}</Wrong>
      {role === "Worker" && !form && (asks
        ? <View style={{ gap: 10 }}><Txt>Remove {name}? Open jobs stay, but without a worker.</Txt><View style={styles.row}><Button small tone="bad" label="Yes, remove" isBusy={busy === "remove"} onPress={() => void run("remove", () => ask("DELETE", `/team/members/${id}`))} /><Button small tone="soft" label="Keep" onPress={() => setAsks(false)} /></View></View>
        : <View style={[styles.row, { marginTop: "auto" }]}><Choice role="button" label="Change skills and days" isChosen={false} onPress={() => setForm({ skills, tools: tools.join(", "), away: awayUntil ? `${Number(awayUntil.slice(8))}.${Number(awayUntil.slice(5, 7))}.${awayUntil.slice(0, 4)}` : "" })} /><Choice role="button" label={`Remove ${name.split(" ")[0]}`} isChosen={false} onPress={() => setAsks(true)} /></View>)}
    </Card>
  );
}

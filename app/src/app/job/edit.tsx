import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { Problem } from "../../api";
import { addDays, dayName, dayOf, readTime } from "../../core/days";
import type { Job } from "../../core/types";
import { Back } from "../../parts/back";
import { Button, Choice, Field, Page, styles, Txt, Wrong } from "../../parts/ui";
import { useStore } from "../../store";
import { useTheme } from "../../theme";

export default function Edit() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { me, jobs } = useStore();
  const job = jobs.find((one) => one.id === id);
  if (me === undefined) return null;
  if (me?.role !== "Manager" || (id && !job)) return <Redirect href="/" />;
  return <Form job={job} />;
}

function Form({ job }: { job?: Job }) {
  const theme = useTheme();
  const router = useRouter();
  const { members, ask } = useStore();
  const today = dayOf(new Date());
  const [form, setForm] = useState({ title: job?.title ?? "", customer: job?.customer ?? "", address: job?.address ?? "", phone: job?.phone ?? "", details: job?.details ?? "", time: job?.plannedTime?.slice(0, 5) ?? "" });
  const [day, setDay] = useState(job?.plannedFor ?? today);
  const [memberId, setMemberId] = useState(job?.memberId ?? null);
  const [list, setList] = useState<{ id?: string; text: string; key: number }[]>(() => (job?.checklist ?? []).map(({ id, text }, key) => ({ id, text, key })));
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const field = (key: keyof typeof form) => ({ value: form[key], onChangeText: (text: string) => setForm((old) => ({ ...old, [key]: text })) });
  const days = Array.from({ length: 14 }, (_, index) => addDays(today, index));
  if (!days.includes(day)) days.unshift(day);

  const save = async () => {
    const time = form.time.trim() ? readTime(form.time) : undefined;
    if (!form.title.trim() || !form.customer.trim() || !form.address.trim()) { setProblem("Write what to do, for whom and where."); return; }
    if (time === null) { setProblem("Write the time like 8:30."); return; }
    setIsBusy(true);
    setProblem(null);
    try {
      await ask(job ? "PUT" : "POST", job ? `/jobs/${job.id}` : "/jobs", { title: form.title, customer: form.customer, address: form.address, phone: form.phone, details: form.details, plannedFor: day, plannedTime: time ? `${time}:00` : null, memberId, checklist: list.map(({ id, text }) => ({ id, text })) });
      if (router.canGoBack()) router.back(); else router.replace("/");
    } catch (wrong) { setProblem(wrong instanceof Problem ? wrong.message : "That did not work."); setIsBusy(false); }
  };

  return (
    <Page title={job ? "Change the job" : "New job"} head={<><Back /><Txt kind="title" level={1} color={theme.black}>{job ? "Change the job" : "New job"}</Txt></>}>
      <Field label="What has to be done?" {...field("title")} maxLength={120} />
      <Field label="Customer" {...field("customer")} maxLength={120} />
      <Field label="Address" {...field("address")} maxLength={200} />
      <Field label="Phone of the customer" {...field("phone")} maxLength={30} keyboardType="phone-pad" />
      <View style={{ gap: 8 }}><Txt kind="strong">Day</Txt><ScrollView horizontal role="radiogroup" aria-label="Day" contentContainerStyle={{ gap: 8, paddingBottom: 8 }}>{days.map((one) => <Choice key={one} label={dayName(one, today)} isChosen={one === day} onPress={() => setDay(one)} />)}</ScrollView></View>
      <Field label="Time" {...field("time")} maxLength={5} placeholder="8:30" />
      <View style={{ gap: 8 }}><Txt kind="strong">Who does it?</Txt><View role="radiogroup" aria-label="Who does it?" style={styles.row}><Choice label="Nobody yet" isChosen={memberId === null} onPress={() => setMemberId(null)} />{members.map(({ id, name }) => <Choice key={id} label={name} isChosen={id === memberId} onPress={() => setMemberId(id)} />)}</View></View>
      <Field label="Details for the worker" {...field("details")} multiline maxLength={2000} />
      <View style={{ gap: 10 }}><Txt kind="strong">Points to check</Txt>
        {list.map(({ key, text }, index) => <View key={key} style={{ flexDirection: "row", alignItems: "flex-end", gap: 8 }}><View style={{ flex: 1 }}><Field label={`Point ${index + 1}`} value={text} maxLength={200} onChangeText={(next) => setList(list.map((item) => (item.key === key ? { ...item, text: next } : item)))} /></View><Button small tone="line" label="Remove" onPress={() => setList(list.filter((item) => item.key !== key))} style={{ minHeight: 54 }} /></View>)}
        {list.length < 30 && <Button small tone="line" label="Add a point" onPress={() => setList([...list, { text: "", key: Math.max(-1, ...list.map(({ key }) => key)) + 1 }])} style={{ alignSelf: "flex-start" }} />}
      </View>
      <Wrong>{problem}</Wrong>
      <Button label={job ? "Save the changes" : "Save the job"} isBusy={isBusy} onPress={() => void save()} />
    </Page>
  );
}

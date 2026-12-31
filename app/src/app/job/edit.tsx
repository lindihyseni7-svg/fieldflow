import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import MapPin from "lucide-react-native/icons/map-pin";
import Sparkles from "lucide-react-native/icons/sparkles";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { adviceFor } from "../../core/advice";
import { addDays, dayName, dayOf, readTime } from "../../core/days";
import { customersOf, hoursText } from "../../core/insight";
import type { Asset, Job, JobType } from "../../core/types";
import { MapView } from "../../parts/map";
import { Shell } from "../../parts/shell";
import { Button, Card, Choice, Face, Field, styles, Switch, Tap, Txt, typeIcons, typeNames, Wrong } from "../../parts/ui";
import { useRun } from "../../parts/use-run";
import { useStore } from "../../store";
import { useTheme } from "../../theme";

type Place = { name: string; latitude: number; longitude: number };
export default function Edit() {
  const { id, from, customer, device } = useLocalSearchParams<{ id?: string; from?: string; customer?: string; device?: string }>();
  const { me, jobs, assets } = useStore();
  const job = jobs.find((one) => one.id === id);
  if (me === undefined) return null;
  if (me?.role !== "Manager" || (id && !job)) return <Redirect href="/" />;
  const asset = assets.find((one) => one.id === device);
  const wanted = customer ?? asset?.customer.trim().toLowerCase();
  const known = wanted ? customersOf(jobs).find(({ key }) => key === wanted) : undefined;
  const start: Partial<Job> | undefined = job ?? jobs.find((one) => one.id === from) ?? (asset ? { title: `Service: ${asset.name}`.slice(0, 120), type: asset.type, customer: asset.customer, address: asset.address, phone: known?.phone ?? null, latitude: known?.latitude ?? null, longitude: known?.longitude ?? null, assetId: asset.id } : known && { customer: known.name, address: known.address, phone: known.phone, latitude: known.latitude, longitude: known.longitude });
  return <Form job={job} start={start} />;
}

const lengths = [30, 60, 90, 120, 180, 240, 480];
function Form({ job, start }: { job?: Job; start?: Partial<Job> }) {
  const theme = useTheme();
  const router = useRouter();
  const { members, jobs, assets, ask } = useStore();
  const { busy, problem, setProblem, run } = useRun();
  const today = dayOf(new Date());
  const [form, setForm] = useState({ title: start?.title ?? "", customer: start?.customer ?? "", address: start?.address ?? "", phone: start?.phone ?? "", details: start?.details ?? "", time: start?.plannedTime?.slice(0, 5) ?? "", needs: start?.needs?.join(", ") ?? "" });
  const [type, setType] = useState<JobType>(start?.type ?? "Water");
  const [isUrgent, setIsUrgent] = useState(start?.isUrgent ?? false);
  const [minutes, setMinutes] = useState(start?.minutes ?? 60);
  const [assetId, setAssetId] = useState(start?.assetId ?? null);
  const [place, setPlace] = useState(start?.latitude != null && start.longitude != null ? { latitude: start.latitude, longitude: start.longitude } : null);
  const [found, setFound] = useState<Place[] | null>(null);
  const [day, setDay] = useState(job?.plannedFor ?? today);
  const [memberId, setMemberId] = useState(job?.memberId ?? null);
  const [list, setList] = useState<{ id?: string; text: string; key: number }[]>(() => (start?.checklist ?? []).map(({ id, text }, key) => ({ id: job && id, text, key })));
  const field = (key: keyof typeof form) => ({ value: form[key], onChangeText: (text: string) => setForm((old) => ({ ...old, [key]: text })) });
  const days = Array.from({ length: 14 }, (_, index) => addDays(today, index));
  if (!days.includes(day)) days.unshift(day);

  const typed = (text: string) => text.trim().toLowerCase();
  // The same work and the same customers come again and again, so nobody has to write them twice.
  const works = typed(form.title) && !job ? [...new Map(jobs.map((one) => [typed(one.title), one])).values()].filter((one) => typed(one.title).includes(typed(form.title)) && typed(one.title) !== typed(form.title)).slice(0, 3) : [];
  const people = typed(form.customer) ? customersOf(jobs).filter(({ key }) => key.includes(typed(form.customer)) && key !== typed(form.customer)).slice(0, 4) : [];
  const devices: Asset[] = assets.filter((asset) => typed(asset.customer) === typed(form.customer));
  const time = form.time.trim() ? readTime(form.time) : null;
  const needs = form.needs.split(",").map((need) => need.trim()).filter(Boolean);
  const draft = { id: job?.id ?? "", type, isUrgent, minutes, needs, plannedFor: day, plannedTime: time ? `${time}:00` : null, latitude: place?.latitude ?? null, longitude: place?.longitude ?? null } as Job;
  const advice = adviceFor(draft, jobs, members, new Date());
  const best = advice[0]?.isPossible ? advice[0] : undefined;
  const mine = advice.find(({ member }) => member.id === memberId);

  const save = async () => {
    if (!form.title.trim() || !form.customer.trim() || !form.address.trim()) { setProblem("Write what to do, for whom and where."); return; }
    if (form.time.trim() && !time) { setProblem("Write the time like 8:30."); return; }
    const body = { title: form.title, customer: form.customer, address: form.address, phone: form.phone, details: form.details, plannedFor: day, plannedTime: draft.plannedTime, memberId, type, isUrgent, minutes, needs, assetId: devices.some(({ id }) => id === assetId) ? assetId : null, ...place, checklist: list.map(({ id, text }) => ({ id, text })) };
    if (await run("save", () => ask(job ? "PUT" : "POST", job ? `/jobs/${job.id}` : "/jobs", body))) { if (router.canGoBack()) router.back(); else router.replace("/"); }
  };
  return (
    <Shell isBack width={760} title={job ? "Change the job" : "New job"}>
      <Card title="1. What">
        <View role="radiogroup" aria-label="What kind of work" style={styles.row}>{(Object.keys(typeNames) as JobType[]).map((one) => { const Icon = typeIcons[one]; return <Choice key={one} label={typeNames[one]} icon={(color) => <Icon size={18} color={color} />} isChosen={one === type} onPress={() => setType(one)} />; })}</View>
        <Field label="What has to be done?" {...field("title")} maxLength={120} placeholder="The radiator stays cold" />
        {works.length > 0 && <View style={{ gap: 6 }}><Txt kind="small" color={theme.quiet}>Like before, with its points to check:</Txt><View style={styles.row}>{works.map((one) => <Choice role="button" key={one.id} label={one.title} isChosen={false} onPress={() => { setForm((old) => ({ ...old, title: one.title, needs: one.needs.join(", ") })); setType(one.type); setMinutes(one.minutes); setList(one.checklist.map(({ text }, key) => ({ text, key }))); }} />)}</View></View>}
        <Switch label="This is urgent" note="It stands at the top for the office and the worker." isOn={isUrgent} onChange={setIsUrgent} />
      </Card>

      <Card title="2. For whom">
        <Field label="Customer" {...field("customer")} maxLength={120} autoComplete="off" />
        {people.length > 0 && <View style={styles.row}>{people.map((one) => <Choice role="button" key={one.key} label={one.name} note={one.address} isChosen={false} onPress={() => { setForm((old) => ({ ...old, customer: one.name, address: one.address, phone: one.phone ?? old.phone })); setPlace(one.latitude !== null && one.longitude !== null ? { latitude: one.latitude, longitude: one.longitude } : null); setFound(null); }} />)}</View>}
        <Field label="Address" value={form.address} onChangeText={(address) => { setForm((old) => ({ ...old, address })); setPlace(null); setFound(null); }} maxLength={200} />
        {place ? <MapView isStill pins={[{ id: "place", ...place, label: form.address, type }]} style={{ height: 180, borderRadius: 16 }} />
          : <View style={{ gap: 8 }}><Button small tone="soft" icon={(color) => <MapPin color={color} size={18} />} label="Find it on the map" disabled={form.address.trim().length < 3} isBusy={busy === "place"} onPress={() => void run("place", async () => { const all = await ask<Place[]>("GET", `/places?q=${encodeURIComponent(form.address.trim())}`); setFound(all); if (all.length === 1) setPlace(all[0]!); })} style={{ alignSelf: "flex-start" }} />
            {found && (found.length === 0 ? <Txt kind="small">The map doesn’t know this address. Try it with the town, or save the job without a place.</Txt> : <><Txt kind="small" color={theme.quiet}>Which one is it?</Txt>{found.map((one) => <Tap key={`${one.latitude},${one.longitude}`} role="button" onPress={() => setPlace(one)} style={{ backgroundColor: theme.soft, borderRadius: 14, padding: 12 }}><Txt kind="small">{one.name}</Txt></Tap>)}</>)}</View>}
        <Field label="Phone of the customer" {...field("phone")} maxLength={30} keyboardType="phone-pad" />
        {devices.length > 0 && <View style={{ gap: 8 }}><Txt kind="smallStrong">Is it about a device?</Txt><View role="radiogroup" aria-label="Device" style={styles.row}><Choice label="No" isChosen={!devices.some(({ id }) => id === assetId)} onPress={() => setAssetId(null)} />{devices.map(({ id, name }) => <Choice key={id} label={name} isChosen={id === assetId} onPress={() => setAssetId(id)} />)}</View></View>}
      </Card>

      <Card title="3. When and who">
        <ScrollView horizontal role="radiogroup" aria-label="Day" contentContainerStyle={{ gap: 8, paddingBottom: 8 }}>{days.map((one) => <Choice key={one} label={dayName(one, today)} isChosen={one === day} onPress={() => setDay(one)} />)}</ScrollView>
        <View style={{ gap: 8 }}><Field label="Time" {...field("time")} maxLength={5} placeholder="8:30" /><View style={styles.row}>{["08:00", "10:00", "13:00", "15:00"].map((one) => <Choice role="button" key={one} label={one} isChosen={false} onPress={() => setForm((old) => ({ ...old, time: one }))} />)}</View></View>
        <View style={{ gap: 8 }}><Txt kind="smallStrong">How long will it take?</Txt><View role="radiogroup" aria-label="How long" style={styles.row}>{(lengths.includes(minutes) ? lengths : [minutes, ...lengths]).map((one) => <Choice key={one} label={hoursText(one)} isChosen={one === minutes} onPress={() => setMinutes(one)} />)}</View></View>
        <View style={{ gap: 10 }}><Txt kind="smallStrong">Who does it?</Txt>
          {best && best.member.id !== memberId && <Tap role="button" aria-label={`Best fit: ${best.member.name}`} onPress={() => setMemberId(best.member.id)} style={{ flexDirection: "row", gap: 12, alignItems: "center", backgroundColor: theme.sunSoft, borderRadius: 18, padding: 14 }}><Face name={best.member.name} /><View style={{ flex: 1 }}><View style={{ flexDirection: "row", gap: 6, alignItems: "center" }}><Sparkles size={16} color={theme.ink} /><Txt kind="strong">{best.member.name} fits best</Txt></View><Txt kind="small">{best.reasons.filter(({ isGood }) => isGood).slice(0, 3).map(({ text }) => text).join(", ")}</Txt></View></Tap>}
          <View role="radiogroup" aria-label="Who does it?" style={styles.row}><Choice label="Nobody yet" isChosen={memberId === null} onPress={() => setMemberId(null)} />{members.map(({ id, name }) => <Choice key={id} label={name} isChosen={id === memberId} onPress={() => setMemberId(id)} />)}</View>
          {mine?.reasons.filter(({ isGood }) => !isGood).map(({ text }) => <Txt key={text} kind="small" color={theme.bad}>{text}</Txt>)}
        </View>
      </Card>

      <Card title="4. Good to know">
        <Field label="Details for the worker" {...field("details")} multiline maxLength={2000} />
        <Field label="What has to come along?" {...field("needs")} maxLength={300} placeholder="Gas meter, pipe press" hint="With a comma between them." />
        <Txt kind="smallStrong">Points to check</Txt>
        {list.map(({ key, text }, index) => <View key={key} style={{ flexDirection: "row", alignItems: "flex-end", gap: 8 }}><View style={{ flex: 1 }}><Field label={`Point ${index + 1}`} value={text} maxLength={200} onChangeText={(next) => setList(list.map((item) => (item.key === key ? { ...item, text: next } : item)))} /></View><Button small tone="soft" label="Remove" onPress={() => setList(list.filter((item) => item.key !== key))} style={{ minHeight: 52 }} /></View>)}
        {list.length < 30 && <Button small tone="soft" label="Add a point" onPress={() => setList([...list, { text: "", key: Math.max(-1, ...list.map(({ key }) => key)) + 1 }])} style={{ alignSelf: "flex-start" }} />}
      </Card>
      <Wrong>{problem}</Wrong>
      <Button label={job ? "Save the changes" : "Save the job"} isBusy={busy === "save"} onPress={() => void save()} />
    </Shell>
  );
}

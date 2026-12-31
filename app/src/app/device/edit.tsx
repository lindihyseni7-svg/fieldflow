import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { readDay } from "../../core/days";
import { customersOf } from "../../core/insight";
import type { Asset, JobType } from "../../core/types";
import { Shell } from "../../parts/shell";
import { Button, Card, Choice, Field, styles, Txt, typeIcons, typeNames, Wrong } from "../../parts/ui";
import { useRun } from "../../parts/use-run";
import { useStore } from "../../store";

export default function EditDevice() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { me, assets } = useStore();
  const asset = assets.find((one) => one.id === id);
  if (me === undefined) return null;
  if (me?.role !== "Manager" || id && !asset) return <Redirect href="/devices" />;
  return <Form asset={asset} />;
}

const show = (day: string | null | undefined) => day ? `${Number(day.slice(8))}.${Number(day.slice(5, 7))}.${day.slice(0, 4)}` : "";
function Form({ asset }: { asset?: Asset }) {
  const router = useRouter();
  const { ask, jobs } = useStore();
  const { busy, problem, setProblem, run } = useRun();
  const [asks, setAsks] = useState(false);
  const [type, setType] = useState<JobType>(asset?.type ?? "Heating");
  const [form, setForm] = useState({ name: asset?.name ?? "", customer: asset?.customer ?? "", address: asset?.address ?? "", serial: asset?.serial ?? "", installedOn: show(asset?.installedOn), warrantyUntil: show(asset?.warrantyUntil), everyMonths: String(asset?.everyMonths ?? ""), notes: asset?.notes ?? "" });
  const field = (key: keyof typeof form) => ({ value: form[key], onChangeText: (text: string) => setForm((old) => ({ ...old, [key]: text })) });
  const known = form.customer.trim() ? customersOf(jobs).filter(({ name }) => name.toLowerCase().includes(form.customer.trim().toLowerCase()) && name !== form.customer).slice(0, 4) : [];
  const save = async () => {
    const [installedOn, warrantyUntil] = [form.installedOn, form.warrantyUntil].map((text) => text.trim() ? readDay(text) : undefined);
    if (!form.name.trim() || !form.customer.trim() || !form.address.trim()) { setProblem("Write what it is, whose it is and where."); return; }
    if (installedOn === null || warrantyUntil === null) { setProblem("Write a day like 31.1.2027."); return; }
    const months = form.everyMonths.trim() ? Number(form.everyMonths) : null;
    if (months !== null && !(Number.isInteger(months) && months > 0 && months <= 120)) { setProblem("Write the months between two services as a number up to 120."); return; }
    if (await run("save", () => ask(asset ? "PUT" : "POST", asset ? `/assets/${asset.id}` : "/assets", { ...form, type, installedOn, warrantyUntil, everyMonths: months }))) router.dismissTo("/devices");
  };
  return (
    <Shell isBack width={680} title={asset ? "Change the device" : "New device"}>
      <Card>
        <View role="radiogroup" aria-label="What kind of work" style={styles.row}>{(Object.keys(typeNames) as JobType[]).map((one) => { const Icon = typeIcons[one]; return <Choice key={one} label={typeNames[one]} icon={(color) => <Icon size={18} color={color} />} isChosen={one === type} onPress={() => setType(one)} />; })}</View>
        <Field label="What is it?" {...field("name")} maxLength={120} placeholder="Gas boiler, 24 kW" />
        <Field label="Customer" {...field("customer")} maxLength={120} />
        {known.length > 0 && <View style={styles.row}>{known.map(({ key, name, address }) => <Choice role="button" key={key} label={name} note={address} isChosen={false} onPress={() => setForm({ ...form, customer: name, address })} />)}</View>}
        <Field label="Address" {...field("address")} maxLength={200} />
        <Field label="Number on the device" {...field("serial")} maxLength={80} />
      </Card>
      <Card title="Service and warranty">
        <Field label="Built in on" {...field("installedOn")} maxLength={10} placeholder="31.1.2025" />
        <Field label="Warranty until" {...field("warrantyUntil")} maxLength={10} placeholder="31.1.2030" />
        <Field label="Months between two services" {...field("everyMonths")} maxLength={3} keyboardType="number-pad" placeholder="12" />
        <Field label="Notes" {...field("notes")} multiline maxLength={1000} />
      </Card>
      <Wrong>{problem}</Wrong>
      <Button label={asset ? "Save the changes" : "Save the device"} isBusy={busy === "save"} onPress={() => void save()} />
      {asset && (asks ? <View style={{ gap: 10 }}><Txt>Delete this device? Its jobs stay.</Txt><View style={styles.row}><Button small tone="bad" label="Yes, delete it" isBusy={busy === "delete"} onPress={() => void run("delete", () => ask("DELETE", `/assets/${asset.id}`)).then((isDone) => { if (isDone) router.dismissTo("/devices"); })} /><Button small tone="soft" label="Keep it" onPress={() => setAsks(false)} /></View></View> : <Button small tone="bad" label="Delete the device" onPress={() => setAsks(true)} style={{ alignSelf: "flex-start" }} />)}
    </Shell>
  );
}

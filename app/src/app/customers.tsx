import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import Link2 from "lucide-react-native/icons/link-2";
import MapPin from "lucide-react-native/icons/map-pin";
import Phone from "lucide-react-native/icons/phone";
import Plus from "lucide-react-native/icons/plus";
import { useState } from "react";
import { Platform, View } from "react-native";
import { home } from "../api";
import { dayName, dayOf } from "../core/days";
import { costOf, customersOf, isOver, money } from "../core/insight";
import { JobCard } from "../parts/job-card";
import { Shell } from "../parts/shell";
import { Button, Card, Face, Field, Stars, styles, Tap, Txt, useIsWide } from "../parts/ui";
import { shareText } from "../platform/share";
import { useStore } from "../store";
import { useTheme } from "../theme";

export default function Customers() {
  const theme = useTheme();
  const router = useRouter();
  const isWide = useIsWide();
  const { name: asked } = useLocalSearchParams<{ name?: string }>();
  const { me, jobs, members, assets } = useStore();
  const [text, setText] = useState("");
  const [told, setTold] = useState<string | null>(null);
  if (me === undefined) return null;
  if (me?.role !== "Manager") return <Redirect href="/" />;
  const today = dayOf(new Date());
  const all = customersOf(jobs);
  const shown = all.filter(({ name, address, phone }) => `${name} ${address} ${phone ?? ""}`.toLowerCase().includes(text.trim().toLowerCase()));
  const one = all.find(({ key }) => key === asked) ?? (isWide ? shown[0] : undefined);
  const page = `${Platform.OS === "web" ? location.origin : home}${me.requestPage}`;

  const list = (
    <View style={{ flex: isWide ? 1 : undefined, gap: 10, minWidth: 0 }}>
      <Field label="Search customers" isHidden placeholder="Name, street or phone" value={text} onChangeText={setText} maxLength={80} />
      {shown.map(({ key, name, address, jobs: own, stars }) => <Tap lift key={key} role="link" aria-current={one?.key === key && isWide ? "true" : undefined} onPress={() => isWide ? router.setParams({ name: key }) : router.push({ pathname: "/customers", params: { name: key } })} style={{ backgroundColor: theme.paper, borderRadius: 20, padding: 14, flexDirection: "row", gap: 13, alignItems: "center", borderWidth: 2, borderColor: one?.key === key && isWide ? theme.blue : theme.paper }}><Face name={name} size={46} /><View style={{ flex: 1 }}><Txt kind="strong">{name}</Txt><Txt kind="small" color={theme.quiet} numberOfLines={1}>{address}</Txt><Txt kind="small" color={theme.quiet}>{own.length} {own.length === 1 ? "job" : "jobs"}</Txt></View>{stars && <Stars value={stars} size={15} />}</Tap>)}
      {shown.length === 0 && <Txt>{all.length ? "Nobody has this name." : "Customers appear here by themselves with their first job."}</Txt>}
    </View>
  );
  const devices = one ? assets.filter(({ customer }) => customer.trim().toLowerCase() === one.key) : [];
  const details = one && (
    <View style={{ flex: isWide ? 1.5 : undefined, gap: 18, minWidth: 0 }}>
      <Card>
        <View style={{ flexDirection: "row", gap: 14, alignItems: "center" }}><Face name={one.name} size={60} /><View style={{ flex: 1 }}><Txt kind="head" level={2}>{one.name}</Txt><Txt color={theme.quiet}>{one.address}</Txt></View></View>
        <Txt>{one.jobs.length} {one.jobs.length === 1 ? "job" : "jobs"}{one.jobs.some((job) => costOf(job)) ? `, material for ${money(one.jobs.reduce((sum, job) => sum + costOf(job), 0))}` : ""}. {isOver(one.jobs[0]!) ? "Last" : "Next"}: {dayName(one.jobs[0]!.plannedFor, today)}.</Txt>
        <View style={styles.row}><Button small label="New job" icon={(color) => <Plus color={color} size={19} />} onPress={() => router.push({ pathname: "/job/edit", params: { customer: one.key } })} />{one.phone && <Button small tone="soft" icon={(color) => <Phone color={color} size={18} />} label={`Call ${one.phone}`} to={`tel:${one.phone.replace(/[^+\d]/g, "")}`} />}<Button small tone="soft" icon={(color) => <MapPin color={color} size={18} />} label="Show the way" to={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(one.address)}`} /></View>
      </Card>
      {devices.length > 0 && <Card title="Devices">{devices.map(({ id, name, serial }) => <Tap key={id} role="link" onPress={() => router.push({ pathname: "/device/[id]", params: { id } })} style={{ minHeight: 44, justifyContent: "center" }}><Txt kind="strong" color={theme.accent}>{name}</Txt>{serial && <Txt kind="small" color={theme.quiet}>Number {serial}</Txt>}</Tap>)}</Card>}
      <View style={{ gap: 10 }}><Txt kind="head" level={2}>History</Txt>{one.jobs.map((job) => <JobCard hasDay key={job.id} job={job} who={members.find(({ id }) => id === job.memberId)?.name ?? null} />)}</View>
    </View>
  );
  if (one && !isWide) return <Shell isBack title={one.name}>{details}</Shell>;
  return (
    <Shell title="Customers">
      <Card color={theme.sunSoft}><Txt kind="head" level={2}>Your page for requests</Txt><Txt>Customers write what is broken, and it arrives in your list at once. Put the link on your website or on an invoice.</Txt><View style={styles.row}><Button small tone="dark" icon={(color) => <Link2 color={color} size={18} />} label={Platform.OS === "web" ? "Copy the link" : "Send the link"} onPress={() => void shareText(page).then(setTold)} /><Button small tone="soft" label="Open the page" to={page} /><View role="status">{told && <Txt kind="small">{told}</Txt>}</View></View></Card>
      {isWide ? <View style={{ flexDirection: "row", gap: 20, alignItems: "flex-start" }}>{list}{details}</View> : list}
    </Shell>
  );
}

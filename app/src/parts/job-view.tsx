import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import Camera from "lucide-react-native/icons/camera";
import Check from "lucide-react-native/icons/check";
import Link2 from "lucide-react-native/icons/link-2";
import MapPin from "lucide-react-native/icons/map-pin";
import Phone from "lucide-react-native/icons/phone";
import Send from "lucide-react-native/icons/send";
import Trash2 from "lucide-react-native/icons/trash-2";
import { useEffect, useState, type ReactNode } from "react";
import { Image, Platform, Pressable, View } from "react-native";
import { home } from "../api";
import { clock, dayName, dayOf, duration, moment } from "../core/days";
import { costOf, hoursText, isOver as hasEnded, money } from "../core/insight";
import { wordsFor } from "../core/news";
import { stateOf } from "../core/state";
import type { Job, JobEvent, JobPhoto } from "../core/types";
import { linkTo } from "../platform/link";
import { photoAddress } from "../platform/photos";
import { findPlace } from "../platform/place";
import { shareText } from "../platform/share";
import { useStore } from "../store";
import { useTheme } from "../theme";
import { Assign } from "./assign";
import { MapView } from "./map";
import { Pop, Pulse } from "./motion";
import { SignatureLines } from "./signature";
import { Badge, Button, Card, Choice, Face, Field, RoundButton, Stars, Status, styles, Switch, Txt, TypeIcon, useIsWide, Wrong } from "./ui";
import { useRun } from "./use-run";

const way = (job: Job) => `https://www.google.com/maps/dir/?api=1&destination=${job.latitude !== null ? `${job.latitude},${job.longitude}` : encodeURIComponent(job.address)}`;
const isMine = (job: Job, me: { id: string } | null | undefined) => me != null && job.memberId === me.id;

/** The one big button for what comes next. On a phone it stays under the thumb. */
export function NextStep({ job }: { job: Job }) {
  const theme = useTheme();
  const router = useRouter();
  const { me, act } = useStore();
  const { busy, run } = useRun();
  if (!isMine(job, me) || hasEnded(job)) return null;
  const withPlace = (kind: "Leave" | "Arrive" | "Start") => () => void run(kind, async () => act({ jobId: job.id, kind, ...await findPlace() }));
  const start = <Button key="start" label="Start the work" tone={job.arrivedAt ? "main" : "soft"} isBusy={busy === "Start"} onPress={withPlace("Start")} style={{ flexGrow: 1 }} />;
  return (
    <View style={{ gap: 8 }}>
      <View style={[styles.row, { flexWrap: "wrap" }]}>
        {job.status === "Started" ? <Button label="Finish the job" icon={(color) => <Check color={color} size={21} strokeWidth={3} />} onPress={() => router.push({ pathname: "/job/finish", params: { id: job.id } })} style={{ flexGrow: 1 }} />
          : !job.acceptedAt && !job.leftAt ? <><Button label="Accept the job" onPress={() => act({ jobId: job.id, kind: "Accept" })} style={{ flexGrow: 1 }} />{start}</>
          : !job.leftAt && !job.arrivedAt ? <><Button label="I’m on my way" isBusy={busy === "Leave"} onPress={withPlace("Leave")} style={{ flexGrow: 1 }} />{start}</>
          : !job.arrivedAt ? <><Button label="I’m here" isBusy={busy === "Arrive"} onPress={withPlace("Arrive")} style={{ flexGrow: 1 }} />{start}</> : start}
      </View>
      {job.status === "Open" && <Txt kind="small" color={theme.quiet} style={{ textAlign: "center" }}>The time is saved, and the place too if you allow it.</Txt>}
    </View>
  );
}

const steps = ["Planned", "On the way", "Working", "Done"];
function Steps({ job }: { job: Job }) {
  const theme = useTheme();
  const today = dayOf(new Date());
  const at = job.status === "Done" ? 3 : job.status === "Started" || job.arrivedAt ? 2 : job.leftAt ? 1 : 0;
  const times = [null, job.leftAt, job.startedAt ?? job.arrivedAt, job.doneAt];
  return (
    <View role="img" aria-label={`Step ${at + 1} of 4: ${steps[at]}`} style={{ flexDirection: "row", gap: 6 }}>
      {steps.map((name, index) => <View key={name} style={{ flex: 1, gap: 5 }}><View style={{ height: 8, borderRadius: 6, backgroundColor: index <= at ? theme.blue : theme.line }} /><Txt kind={index === at ? "smallStrong" : "small"} color={index <= at ? theme.ink : theme.quiet} style={{ fontSize: 13, lineHeight: 17 }}>{name}</Txt>{times[index] && <Txt kind="small" color={theme.quiet} style={{ fontSize: 13, lineHeight: 16 }}>{moment(times[index], today)}</Txt>}</View>)}
    </View>
  );
}

export function JobView({ job }: { job: Job }) {
  const theme = useTheme();
  const router = useRouter();
  const isWide = useIsWide();
  const { me, members, assets, act, ask, isSharing, share } = useStore();
  const { busy, problem, run } = useRun();
  const [told, setTold] = useState<string | null>(null);
  const [asks, setAsks] = useState(false);
  const [isPlanning, setIsPlanning] = useState(false);
  const isOver = hasEnded(job), isManager = me?.role === "Manager", mine = isMine(job, me);
  const who = members.find(({ id }) => id === job.memberId);
  const asset = assets.find(({ id }) => id === job.assetId);
  const now = new Date();
  const address = Platform.OS === "web" ? `${location.origin}${job.page}` : `${home}${job.page}`;

  const main = (
    <View style={{ gap: 18, flex: isWide ? 1.55 : undefined, minWidth: 0 }}>
      <Card>
        <View style={{ flexDirection: "row", gap: 14, alignItems: "center" }}><TypeIcon type={job.type} size={56} /><View style={{ flex: 1, gap: 6 }}><View style={styles.row}><Status job={job} />{job.isUrgent && <Badge label="Urgent" tone="bad" />}</View><Txt>{dayName(job.plannedFor, dayOf(now))}{job.plannedTime ? ` at ${clock(job.plannedTime)}` : ""}, about {hoursText(job.minutes)}</Txt></View></View>
        {job.status !== "Cancelled" && !job.isRequest && <Steps job={job} />}
        {job.status === "Started" && !job.waitsFor && <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}><Pulse color={theme.blue} /><Txt kind="strong">Working since {moment(job.startedAt!, dayOf(now))}</Txt></View>}
        <Wrong>{problem}</Wrong>
        {isWide && <NextStep job={job} />}
        {mine && job.leftAt && !job.arrivedAt && job.status === "Open" && <Switch label="Show the office where I am" note="Only until you arrive, and only while this app is open." isOn={isSharing} onChange={share} />}
        {(mine || isManager) && !isOver && !job.isRequest && (job.waitsFor
          ? <Button small tone="soft" label="The work can go on" onPress={() => act({ jobId: job.id, kind: "Wait" })} style={{ alignSelf: "flex-start" }} />
          : (mine && (job.status === "Started" || job.arrivedAt)) && <View style={styles.row}><Button small tone="soft" label="Wait for parts" onPress={() => act({ jobId: job.id, kind: "Wait", text: "Parts" })} /><Button small tone="soft" label="Wait for the customer" onPress={() => act({ jobId: job.id, kind: "Wait", text: "Customer" })} /></View>)}
        {job.status === "Done" && <View style={{ gap: 10 }}><Txt kind="strong">Done in {duration(job.startedAt!, job.doneAt!)}</Txt><Txt>{job.summary}</Txt>
          {job.signature && <View style={{ width: 240, aspectRatio: 300 / 120, backgroundColor: "#ffffff", borderRadius: 12 }} role="img" aria-label="Signature of the customer"><SignatureLines path={job.signature} /></View>}
          {job.signedBy && <Txt kind="small" color={theme.quiet}>Signed by {job.signedBy}</Txt>}</View>}
        {job.stars !== null && <View style={{ backgroundColor: theme.sunSoft, borderRadius: 16, padding: 14, gap: 6 }}><Stars value={job.stars} size={24} />{job.opinion && <Txt>“{job.opinion}”</Txt>}</View>}
      </Card>

      {isManager && !isOver && (isPlanning || job.isRequest || !job.memberId) && job.status === "Open" && <Card title={job.isRequest ? "Plan this request" : "Give it to somebody"}><Assign key={`${job.memberId}${job.plannedFor}`} job={job} onDone={() => setIsPlanning(false)} /></Card>}

      {(job.details || job.needs.length > 0) && <Card title="Good to know">
        {job.details && <Txt>{job.details}</Txt>}
        {job.needs.length > 0 && <View style={{ gap: 8 }}><Txt kind="smallStrong">Bring along</Txt><View style={styles.row}>{job.needs.map((need) => <Badge key={need} label={need} tone="blue" />)}</View></View>}
      </Card>}

      {job.checklist.length > 0 && <Card title="To check" action={<Txt kind="smallStrong" color={theme.quiet}>{job.checklist.filter(({ done }) => done).length} of {job.checklist.length}</Txt>}><View style={{ gap: 8 }}>{job.checklist.map(({ id, text, done }) => (
        <Pressable key={id} role="checkbox" aria-checked={done} aria-label={text} aria-disabled={isOver} disabled={isOver} onPress={() => act({ jobId: job.id, kind: "Check", itemId: id, done: !done })} style={{ flexDirection: "row", gap: 14, alignItems: "center", minHeight: 56, borderRadius: 16, paddingHorizontal: 14, backgroundColor: done ? theme.goodSoft : theme.soft }}>
          <Pop trigger={done}><View style={{ width: 32, height: 32, borderWidth: 2, borderRadius: 16, borderColor: done ? theme.good : theme.edge, backgroundColor: done ? theme.good : theme.paper, alignItems: "center", justifyContent: "center" }}>{done && <Check color={theme.paper} size={20} strokeWidth={3.5} />}</View></Pop>
          <Txt style={{ flex: 1 }}>{text}</Txt>
        </Pressable>
      ))}</View></Card>}

      <Photos job={job} />
      <Materials job={job} canChange={!isOver} />
      <Talk job={job} />
      <Card title="What happened"><View style={{ gap: 14 }}>{job.events.toReversed().map((event) => <EventRow key={event.id} event={event} />)}</View></Card>
    </View>
  );

  const side = (
    <View style={{ gap: 18, flex: isWide ? 1 : undefined, minWidth: 0 }}>
      <Card>
        {job.latitude !== null && job.longitude !== null && <MapView isStill pins={[{ id: job.id, latitude: job.latitude, longitude: job.longitude, label: job.address, type: job.type }]} style={{ height: 170, borderRadius: 16 }} />}
        <View style={{ gap: 2 }}><Txt kind="head" level={2}>{job.customer}</Txt><Txt color={theme.quiet}>{job.address}</Txt></View>
        <View style={styles.row}>
          <Button small tone="blue" icon={(color) => <MapPin color={color} size={19} />} label="Show the way" to={way(job)} />
          {job.phone && <Button small tone="soft" icon={(color) => <Phone color={color} size={19} />} label={`Call ${job.phone}`} to={`tel:${job.phone.replace(/[^+\d]/g, "")}`} />}
        </View>
      </Card>
      {isManager && <Card title="Worker">
        {who ? <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}><Face name={who.name} /><Txt kind="strong" style={{ flex: 1 }}>{who.name} has this job</Txt></View> : <Txt color={theme.bad}>Nobody has this job yet</Txt>}
        {job.status === "Open" && job.memberId && !isPlanning && <Button small tone="soft" label="Give it to somebody else" onPress={() => setIsPlanning(true)} style={{ alignSelf: "flex-start" }} />}
      </Card>}
      {asset && <Card title="Device"><Txt kind="strong">{asset.name}</Txt>{asset.serial && <Txt kind="small" color={theme.quiet}>Number {asset.serial}</Txt>}<Button small tone="soft" label="Show the device" onPress={() => router.push({ pathname: "/device/[id]", params: { id: asset.id } })} style={{ alignSelf: "flex-start" }} /></Card>}
      {job.status !== "Cancelled" && <Card title="Page for the customer">
        <Txt kind="small" color={theme.quiet}>{job.status === "Done" ? "The report with times, photos and signature. The customer can give stars there." : "It shows who comes and when. After the work, the report is there."}</Txt>
        <View style={styles.row}><Button small tone="soft" icon={(color) => <Link2 color={color} size={19} />} label={Platform.OS === "web" ? "Copy the link" : "Send the link"} onPress={() => void shareText(address).then(setTold)} /><Button small tone="soft" label="Open the page" to={address} /></View>
        <View role="status">{told && <Txt kind="small">{told}</Txt>}</View>
      </Card>}
      {isManager && <Card title="Office">
        {asks ? <View style={{ gap: 10 }}><Txt>Cancel this job? The worker sees it at once.</Txt><View style={styles.row}><Button small tone="bad" label="Yes, cancel it" isBusy={busy === "cancel"} onPress={() => void run("cancel", () => ask("POST", `/jobs/${job.id}/cancel`)).then(() => setAsks(false))} /><Button small tone="soft" label="Keep it" onPress={() => setAsks(false)} /></View></View>
          : <View style={styles.row}>
            {!isOver && <Button small tone="soft" label="Change the job" onPress={() => router.push({ pathname: "/job/edit", params: { id: job.id } })} />}
            {!isOver && <Button small tone="bad" label="Cancel the job" onPress={() => setAsks(true)} />}
            {isOver && <Button small tone="soft" label="Open it again" isBusy={busy === "reopen"} onPress={() => void run("reopen", () => ask("POST", `/jobs/${job.id}/reopen`))} />}
            {isOver && <Button small tone="soft" label="Plan it once more" onPress={() => router.push({ pathname: "/job/edit", params: { from: job.id } })} />}
          </View>}
      </Card>}
    </View>
  );
  return isWide ? <View style={{ flexDirection: "row", gap: 20, alignItems: "flex-start" }}>{main}{side}</View> : <>{main}{side}</>;
}

function Photos({ job }: { job: Job }) {
  const { addPhoto } = useStore();
  const { busy, problem, setProblem, run } = useRun();
  const takePhoto = () => run("photo", async () => {
    // A browser on a computer has no camera app, so there people choose a file.
    if (Platform.OS !== "web" && !(await ImagePicker.requestCameraPermissionsAsync()).granted) { setProblem("Allow the camera in the settings of your phone."); return; }
    const taken = Platform.OS === "web" ? await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"] }) : await ImagePicker.launchCameraAsync({ quality: 1 });
    const asset = taken.assets?.[0];
    if (!asset) return;
    // Small enough for a weak signal, and big enough to see the work.
    const context = ImageManipulator.manipulate(asset.uri);
    if (Math.max(asset.width, asset.height) > 1400) context.resize(asset.width >= asset.height ? { width: 1400 } : { height: 1400 });
    const saved = await (await context.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.7 });
    await addPhoto(job.id, saved.uri);
  });
  if (job.status === "Cancelled" && job.photos.length === 0) return null;
  return (
    <Card title="Photos">
      {job.photos.length > 0 && <View style={styles.row}>{job.photos.map((photo, index) => <PhotoView key={photo.id} photo={photo} label={`Photo ${index + 1}${photo.waits ? ", waits on this phone" : ""}`} />)}</View>}
      <Wrong>{problem}</Wrong>
      {job.status !== "Cancelled" && <Button small tone="soft" icon={(color) => <Camera color={color} size={20} />} isBusy={busy === "photo"} label={Platform.OS === "web" ? "Add a photo" : "Take a photo"} onPress={() => void takePhoto()} style={{ alignSelf: "flex-start" }} />}
    </Card>
  );
}

const readNumber = (text: string) => { const value = Number(text.trim().replace(",", ".")); return text.trim() && Number.isFinite(value) && value >= 0 ? value : null; };
function Materials({ job, canChange }: { job: Job; canChange: boolean }) {
  const theme = useTheme();
  const { act, jobs } = useStore();
  const [form, setForm] = useState<{ name: string; amount: string; price: string } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  if (!canChange && job.materials.length === 0) return null;
  // What was used before is only one press away, with its price.
  const known = [...new Map(jobs.flatMap(({ materials }) => materials).map((one) => [one.name.toLowerCase(), one])).values()].filter(({ name }) => !job.materials.some((used) => used.name === name)).filter(({ name }) => !form?.name || name.toLowerCase().includes(form.name.toLowerCase()) && name !== form.name).slice(0, 5);
  const add = () => {
    const amount = readNumber(form!.amount), price = form!.price.trim() ? readNumber(form!.price) : 0;
    if (!form!.name.trim() || !amount || price === null) { setProblem("Write a name and an amount. The price can stay empty."); return; }
    act({ jobId: job.id, kind: "Material", itemId: `m${Date.now().toString(36)}`, text: form!.name.trim(), amount, price });
    setForm(null);
    setProblem(null);
  };
  return (
    <Card title="Material" action={job.materials.length > 0 && <Txt kind="strong">{money(costOf(job))}</Txt>}>
      {job.materials.map(({ id, name, amount, price }) => <View key={id} style={{ flexDirection: "row", gap: 12, alignItems: "center" }}><View style={{ flex: 1 }}><Txt kind="strong">{name}</Txt><Txt kind="small" color={theme.quiet}>{amount} × {money(price)}</Txt></View><Txt>{money(amount * price)}</Txt>{canChange && <RoundButton size={44} label={`Remove ${name}`} icon={(color) => <Trash2 size={18} color={color} />} onPress={() => act({ jobId: job.id, kind: "Material", itemId: id, amount: 0 })} />}</View>)}
      {form && <View style={{ gap: 12 }}>
        <Field label="What did you use?" value={form.name} onChangeText={(name) => setForm({ ...form, name })} maxLength={80} autoFocus />
        {known.length > 0 && <View style={styles.row}>{known.map((one) => <Choice role="button" key={one.name} label={one.name} isChosen={false} onPress={() => setForm({ ...form, name: one.name, price: String(one.price) })} />)}</View>}
        <View style={{ flexDirection: "row", gap: 12 }}><View style={{ flex: 1 }}><Field label="Amount" value={form.amount} onChangeText={(amount) => setForm({ ...form, amount })} keyboardType="decimal-pad" maxLength={8} /></View><View style={{ flex: 1 }}><Field label="Price for one, in euro" value={form.price} onChangeText={(price) => setForm({ ...form, price })} keyboardType="decimal-pad" maxLength={9} /></View></View>
        <Wrong>{problem}</Wrong>
        <View style={styles.row}><Button small label="Add it" onPress={add} /><Button small tone="soft" label="Close" onPress={() => { setForm(null); setProblem(null); }} /></View>
      </View>}
      {!form && canChange && <Button small tone="soft" label="Add material" onPress={() => setForm({ name: "", amount: "1", price: "" })} style={{ alignSelf: "flex-start" }} />}
    </Card>
  );
}

/** Notes stay in the team. Answers go to the page of the customer. */
function Talk({ job }: { job: Job }) {
  const theme = useTheme();
  const { act } = useStore();
  const [to, setTo] = useState<"Note" | "Answer">("Note");
  const [text, setText] = useState("");
  const all = job.events.filter(({ kind }) => kind === "Note" || kind === "Message" || kind === "Answer");
  if (job.status === "Cancelled" && all.length === 0) return null;
  const send = () => { act({ jobId: job.id, kind: to, text: text.trim() }); setText(""); };
  return (
    <Card title="Notes and messages">
      {all.map((event) => { const isCustomer = event.kind === "Message"; return <View key={event.id} style={{ alignSelf: isCustomer ? "flex-start" : "flex-end", maxWidth: "88%", backgroundColor: isCustomer ? theme.sunSoft : event.kind === "Answer" ? theme.blueSoft : theme.soft, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10, gap: 2 }}><Txt kind="small" color={theme.quiet}>{event.by}{isCustomer ? ", customer" : event.kind === "Answer" ? " to the customer" : ", only for the team"}{event.waits ? ", waits on this phone" : ""}</Txt><Txt>{event.text}</Txt></View>; })}
      {job.status !== "Cancelled" && <>
        <View role="radiogroup" aria-label="Who can read it?" style={styles.row}><Choice label="Note for the team" isChosen={to === "Note"} onPress={() => setTo("Note")} /><Choice label="Message to the customer" isChosen={to === "Answer"} onPress={() => setTo("Answer")} /></View>
        <Field label={to === "Note" ? "Note for the team" : "Message to the customer"} isHidden value={text} onChangeText={setText} multiline maxLength={2000} placeholder={to === "Note" ? "The valve was stuck …" : "I am there in ten minutes …"} style={{ minHeight: 76 }} />
        <Button small tone="soft" icon={(color) => <Send color={color} size={18} />} label={to === "Note" ? "Add the note" : "Send the message"} disabled={!text.trim()} onPress={send} style={{ alignSelf: "flex-start" }} />
      </>}
    </Card>
  );
}

function EventRow({ event }: { event: JobEvent }) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: "row", gap: 12 }}>
      <Face name={event.by} size={36} />
      <View style={{ flex: 1 }}>
        <Txt kind="small"><Txt kind="smallStrong">{event.by}</Txt> {wordsFor(event)}</Txt>
        <Txt kind="small" color={event.waits ? theme.bad : theme.quiet}>{moment(event.at, dayOf(new Date()))}{event.waits ? ", waits on this phone" : ""}</Txt>
        {event.latitude !== null && <Txt kind="small" color={theme.accent} style={{ textDecorationLine: "underline" }} {...linkTo(`https://www.google.com/maps/search/?api=1&query=${event.latitude},${event.longitude}`)}>Show the place</Txt>}
      </View>
    </View>
  );
}

function PhotoView({ photo, label }: { photo: JobPhoto; label: string }) {
  const theme = useTheme();
  const [local, setLocal] = useState<string | null>(null);
  useEffect(() => { if (photo.waits) { let isHere = true; void photoAddress(photo.id).then((found) => { if (isHere) setLocal(found); }).catch(() => undefined); return () => { isHere = false; }; } }, [photo.id, photo.waits]);
  const uri = photo.waits ? local : `${home}${photo.url}`;
  return <Pressable aria-label={label} disabled={photo.waits} {...(photo.waits ? { role: "img" } : linkTo(uri!))} style={{ width: 148, height: 112, borderRadius: 16, overflow: "hidden", backgroundColor: theme.line, borderWidth: photo.waits ? 3 : 0, borderColor: theme.sun }}>{uri && <Image source={{ uri }} alt="" style={{ flex: 1 }} resizeMode="cover" />}</Pressable>;
}

export const HeadLine = ({ job }: { job: Job }): ReactNode => <Txt>Job {job.number} for {job.customer}{stateOf(job) === "Request" ? ", a new request" : ""}</Txt>;

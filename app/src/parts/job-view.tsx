import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import Camera from "lucide-react-native/icons/camera";
import Check from "lucide-react-native/icons/check";
import MapPin from "lucide-react-native/icons/map-pin";
import Phone from "lucide-react-native/icons/phone";
import { useEffect, useState } from "react";
import { Image, Platform, Pressable, View } from "react-native";
import { home, Problem } from "../api";
import { clock, dayName, dayOf, duration, moment } from "../core/days";
import type { Job, JobEvent, JobPhoto } from "../core/types";
import { linkTo } from "../platform/link";
import { photoAddress } from "../platform/photos";
import { findPlace } from "../platform/place";
import { useStore } from "../store";
import { useTheme } from "../theme";
import { SignatureLines } from "./signature";
import { Button, Field, Stripes, styles, Txt, Wrong } from "./ui";

const place = (address: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;

export function JobHead({ job }: { job: Job }) {
  const theme = useTheme();
  return (
    <>
      <Txt kind="strong" color={theme.black}>{dayName(job.plannedFor, dayOf(new Date()))}{job.plannedTime ? `, ${clock(job.plannedTime)}` : ""}</Txt>
      <Txt kind="title" level={1} color={theme.black}>{job.title}</Txt>
      <Txt color={theme.black}>Job {job.number} for {job.customer}</Txt>
    </>
  );
}

export function JobView({ job }: { job: Job }) {
  const theme = useTheme();
  const router = useRouter();
  const { me, members, act, addPhoto, ask } = useStore();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const isOver = job.status === "Done" || job.status === "Cancelled";
  const isManager = me?.role === "Manager";
  const who = members.find(({ id }) => id === job.memberId)?.name;

  const run = async (name: string, work: () => Promise<unknown>) => {
    setBusy(name);
    setProblem(null);
    try { await work(); } catch (wrong) { setProblem(wrong instanceof Problem ? wrong.message : "That did not work. Try it again."); } finally { setBusy(null); }
  };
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

  return (
    <>
      {job.status === "Started" && <View><Stripes height={16} /><View style={{ backgroundColor: theme.paper, padding: 14 }}><Txt kind="sign">Working since {moment(job.startedAt!, dayOf(new Date()))}</Txt></View></View>}
      <Wrong>{problem}</Wrong>
      {job.status === "Open" && <View style={{ gap: 8 }}><Button label="Start the work" isBusy={busy === "start"} onPress={() => run("start", async () => { act({ jobId: job.id, kind: "Start", ...await findPlace() }); })} /><Txt kind="small" color={theme.quiet}>The time is saved, and the place too if you allow it.</Txt></View>}
      {job.status === "Started" && <Button label="Finish the job" onPress={() => router.push({ pathname: "/job/finish", params: { id: job.id } })} />}

      {job.status === "Done" && <Panel title={`Done in ${duration(job.startedAt!, job.doneAt!)}`}>
        <Txt>{job.summary}</Txt>
        {job.signature && <View style={{ width: 240, aspectRatio: 300 / 120, backgroundColor: "#ffffff" }} role="img" aria-label="Signature of the customer"><SignatureLines path={job.signature} /></View>}
        {job.signedBy && <Txt kind="small" color={theme.quiet}>Signed by {job.signedBy}</Txt>}
        {job.report ? <Button small tone="line" label="Open the report for the customer" to={`${home}${job.report}`} /> : <Txt kind="small" color={theme.quiet}>The report is ready when this phone has a connection.</Txt>}
      </Panel>}
      {job.status === "Cancelled" && <Panel title="Cancelled"><Txt>The office has cancelled this job.</Txt></Panel>}

      <View style={{ gap: 14 }}>
        <Txt>{job.address}</Txt>
        {isManager && <Txt color={who ? theme.ink : theme.bad}>{who ? `${who} has this job` : "Nobody has this job yet"}</Txt>}
        <View style={styles.row}>
          <Button small tone="line" icon={<MapPin color={theme.ink} size={20} />} label="Show the way" to={place(job.address)} />
          {job.phone && <Button small tone="line" icon={<Phone color={theme.ink} size={20} />} label={`Call ${job.phone}`} to={`tel:${job.phone.replace(/[^+\d]/g, "")}`} />}
        </View>
        {job.details && <Txt style={{ borderLeftWidth: 6, borderColor: theme.orange, paddingLeft: 12 }}>{job.details}</Txt>}
      </View>

      {job.checklist.length > 0 && <Panel title="To check">{job.checklist.map(({ id, text, done }) => (
        <Pressable key={id} role="checkbox" aria-checked={done} aria-label={text} aria-disabled={isOver} disabled={isOver} onPress={() => act({ jobId: job.id, kind: "Check", itemId: id, done: !done })} style={{ flexDirection: "row", gap: 14, alignItems: "center", minHeight: 52, borderTopWidth: 1, borderColor: theme.line }}>
          <View style={{ width: 34, height: 34, borderWidth: 3, borderRadius: 4, borderColor: done ? theme.good : theme.ink, backgroundColor: done ? theme.good : "transparent", alignItems: "center", justifyContent: "center" }}>{done && <Check color={theme.paper} size={24} strokeWidth={3.5} />}</View>
          <Txt style={{ flex: 1 }}>{text}</Txt>
        </Pressable>
      ))}</Panel>}

      {(job.status !== "Cancelled" || job.photos.length > 0) && <Panel title="Photos">
        {job.photos.length > 0 && <View style={styles.row}>{job.photos.map((photo, index) => <PhotoView key={photo.id} photo={photo} label={`Photo ${index + 1}${photo.waits ? ", waits on this phone" : ""}`} />)}</View>}
        {job.status !== "Cancelled" && <Button small tone="line" icon={<Camera color={theme.ink} size={20} />} isBusy={busy === "photo"} label={Platform.OS === "web" ? "Add a photo" : "Take a photo"} onPress={() => void takePhoto()} />}
      </Panel>}

      <Panel title="What happened">
        {job.status !== "Cancelled" && <View style={{ gap: 10 }}><Field label="Note for the office" value={note} onChangeText={setNote} multiline maxLength={2000} style={{ minHeight: 76 }} /><Button small tone="line" label="Add the note" disabled={!note.trim()} onPress={() => { act({ jobId: job.id, kind: "Note", text: note.trim() }); setNote(""); }} style={{ alignSelf: "flex-start" }} /></View>}
        {job.events.toReversed().map((event) => <EventRow key={event.id} event={event} />)}
      </Panel>

      {isManager && <View style={styles.row}>
        {!isOver && <Button small tone="line" label="Change the job" onPress={() => router.push({ pathname: "/job/edit", params: { id: job.id } })} />}
        {!isOver && <Button small tone="bad" label="Cancel the job" isBusy={busy === "cancel"} onPress={() => void run("cancel", () => ask("POST", `/jobs/${job.id}/cancel`))} />}
        {isOver && <Button small tone="line" label="Open it again" isBusy={busy === "reopen"} onPress={() => void run("reopen", () => ask("POST", `/jobs/${job.id}/reopen`))} />}
      </View>}
    </>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  const theme = useTheme();
  return <View style={{ backgroundColor: theme.paper, borderRadius: 4, padding: 16, gap: 12 }}><Txt kind="sign" level={2}>{title}</Txt>{children}</View>;
}

const words = { Created: "wrote the job", Changed: "changed the job", Started: "started", Note: "", Photo: "added a photo", Finished: "finished", Cancelled: "cancelled the job", Reopened: "opened the job again" };
function EventRow({ event }: { event: JobEvent }) {
  const theme = useTheme();
  return (
    <View style={{ borderTopWidth: 1, borderColor: theme.line, paddingTop: 10, gap: 2 }}>
      <Txt><Txt kind="strong">{event.by}</Txt> {event.kind === "Note" ? event.text : words[event.kind]}</Txt>
      <Txt kind="small" color={event.waits ? theme.accent : theme.quiet}>{moment(event.at, dayOf(new Date()))}{event.waits ? ", waits on this phone" : ""}</Txt>
      {event.latitude !== null && <Txt kind="small" color={theme.accent} style={{ textDecorationLine: "underline" }} {...linkTo(place(`${event.latitude},${event.longitude}`))}>Show the place</Txt>}
    </View>
  );
}

function PhotoView({ photo, label }: { photo: JobPhoto; label: string }) {
  const theme = useTheme();
  const [local, setLocal] = useState<string | null>(null);
  useEffect(() => { if (photo.waits) { let isHere = true; void photoAddress(photo.id).then((found) => { if (isHere) setLocal(found); }).catch(() => undefined); return () => { isHere = false; }; } }, [photo.id, photo.waits]);
  const uri = photo.waits ? local : `${home}${photo.url}`;
  return <Pressable aria-label={label} disabled={photo.waits} {...(photo.waits ? { role: "img" } : linkTo(uri!))} style={{ width: 132, height: 100, backgroundColor: theme.line, borderWidth: photo.waits ? 3 : 0, borderColor: theme.orange }}>{uri && <Image source={{ uri }} alt="" style={{ flex: 1 }} resizeMode="cover" />}</Pressable>;
}

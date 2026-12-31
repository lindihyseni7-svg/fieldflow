import Camera from "lucide-react-native/icons/camera";
import ListChecks from "lucide-react-native/icons/list-checks";
import PenLine from "lucide-react-native/icons/pen-line";
import SmartphoneIcon from "lucide-react-native/icons/smartphone";
import Monitor from "lucide-react-native/icons/monitor";
import { useState, type ReactNode } from "react";
import { View } from "react-native";
import { useTheme } from "../theme";
import { Rise } from "./motion";
import { Button, Switch, Txt, useIsWide } from "./ui";

const kinds = { tick: ["Point ticked", ListChecks], photo: ["Photo taken", Camera], note: ["Note written", PenLine] } as const;
type Entry = { id: number; kind: keyof typeof kinds; hasWaited: boolean };
/** Shows the idea of the queue in ten seconds. It sends nothing anywhere. */
export function SignalToy() {
  const theme = useTheme();
  const isWide = useIsWide();
  const [isOn, setIsOn] = useState(false);
  const [phone, setPhone] = useState<Entry[]>([]);
  const [office, setOffice] = useState<Entry[]>([]);
  const [count, setCount] = useState(1);
  const deliver = (all: Entry[]) => setOffice((old) => [...all.toReversed(), ...old].slice(0, 5));
  const add = (kind: Entry["kind"]) => { const entry = { id: count, kind, hasWaited: !isOn }; setCount(count + 1); if (isOn) deliver([entry]); else setPhone((old) => [entry, ...old].slice(0, 5)); };
  const turn = (next: boolean) => { setIsOn(next); if (next) { deliver(phone.toReversed()); setPhone([]); } };
  return (
    <View style={{ flexDirection: isWide ? "row" : "column", gap: 18 }}>
      <Side title="The phone in the cellar" icon={<SmartphoneIcon color={theme.sun} />} empty="Press a button above." entries={phone} note="waits">
        <View style={{ backgroundColor: theme.paper, borderRadius: 18, padding: 14 }}><Switch label={isOn ? "There is a signal" : "No signal"} isOn={isOn} onChange={turn} /></View>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{(Object.keys(kinds) as Entry["kind"][]).map((kind) => { const [, Icon] = kinds[kind]; return <Button key={kind} small label={{ tick: "Tick a point", photo: "Take a photo", note: "Write a note" }[kind]} icon={(color) => <Icon size={18} color={color} />} onPress={() => add(kind)} />; })}</View>
      </Side>
      <Side title="The office" icon={<Monitor color={theme.sun} />} empty="Nothing has arrived yet. Turn the signal on." entries={office} note="arrived" />
    </View>
  );
}

function Side({ title, icon, entries, empty, note, children }: { title: string; icon: ReactNode; entries: Entry[]; empty: string; note: string; children?: ReactNode }) {
  return (
    <View style={{ flex: 1, backgroundColor: "#1b3655", borderRadius: 26, padding: 20, gap: 14 }}>
      <View style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>{icon}<Txt kind="head" color="#ffffff" level={3}>{title}</Txt></View>
      {children}
      <View role="status" style={{ gap: 8, minHeight: 148 }}>
        {entries.length === 0 && <Txt color="#c6d6e6">{empty}</Txt>}
        {entries.map(({ id, kind, hasWaited }) => { const [label, Icon] = kinds[kind]; return <Rise key={id} from={note === "arrived" ? -26 : 20}><View style={{ backgroundColor: "#ffffff", borderRadius: 15, paddingHorizontal: 14, paddingVertical: 9, flexDirection: "row", gap: 11, alignItems: "center" }}><Icon size={19} color="#0a58b8" /><Txt kind="smallStrong" color="#10243a" style={{ flex: 1 }}>{label}</Txt><Txt kind="small" color="#4d6176">No. {id}, {note}{note === "arrived" && hasWaited ? " later" : ""}</Txt></View></Rise>; })}
      </View>
    </View>
  );
}

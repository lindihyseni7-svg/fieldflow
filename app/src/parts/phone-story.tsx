import Check from "lucide-react-native/icons/check";
import CloudOff from "lucide-react-native/icons/cloud-off";
import Pause from "lucide-react-native/icons/pause";
import Play from "lucide-react-native/icons/play";
import Truck from "lucide-react-native/icons/truck";
import { useEffect, useState } from "react";
import { View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { Pop, Pulse, Rise, useMotion } from "./motion";
import { Badge, RoundButton, Txt, TypeIcon } from "./ui";
import { useTheme } from "../theme";

const scenes = ["A new job arrives", "The office sees who drives", "In the cellar, without a signal", "The customer signs", "Back outside, all of it is sent"];
/** A made-up job on a phone, step by step. It is a picture that moves, not the app itself. */
export function PhoneStory() {
  const theme = useTheme();
  const isWanted = useMotion();
  const [scene, setScene] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const runs = isWanted && !isPaused;
  useEffect(() => { if (!runs) return; const timer = setInterval(() => setScene((old) => (old + 1) % scenes.length), 3400); return () => clearInterval(timer); }, [runs]);
  const isOff = scene === 2 || scene === 3;
  return (
    <View style={{ alignItems: "center", gap: 14 }}>
      <View role="img" aria-label={`Example: ${scenes[scene]}`} style={{ width: 274, height: 486, backgroundColor: theme.page, borderWidth: 9, borderColor: "#0a1828", borderRadius: 42, overflow: "hidden" }}>
        <View style={{ height: 34, alignItems: "center", paddingTop: 7 }}><View style={{ width: 78, height: 18, borderRadius: 12, backgroundColor: "#0a1828" }} /></View>
        <View style={{ padding: 14, paddingTop: 6, gap: 12, flex: 1 }}>
          {isOff && <Rise from={-16}><View style={{ backgroundColor: "#10243a", borderRadius: 14, padding: 10, flexDirection: "row", gap: 8, alignItems: "center" }}><CloudOff size={17} color="#ffc83d" /><Txt kind="small" color="#ffffff" style={{ fontSize: 12.5, lineHeight: 16, flex: 1 }}>No signal. You can go on working.</Txt></View></Rise>}
          <View style={{ flexDirection: "row", gap: 10, alignItems: "center" }}><TypeIcon type="Water" size={42} /><View style={{ flex: 1 }}><Txt kind="strong" style={{ fontSize: 16, lineHeight: 20 }}>Install a water heater</Txt><Txt kind="small" color={theme.quiet} style={{ fontSize: 13, lineHeight: 17 }}>Café Dodona, 11:00</Txt></View></View>
          <View key={scene} style={{ flex: 1, gap: 9 }}>
            {scene === 0 && <Rise style={{ flex: 1, gap: 10 }}><Badge label="New for you" tone="sun" /><Txt kind="small">80 litres, the new one stands in the cellar. There is no signal down there.</Txt>{["Pipe press", "Water heater, 80 l"].map((need) => <View key={need} style={{ backgroundColor: theme.paper, borderRadius: 14, padding: 11 }}><Txt kind="small" color={theme.quiet} style={{ fontSize: 12, lineHeight: 15 }}>Bring along</Txt><Txt kind="smallStrong">{need}</Txt></View>)}<View style={{ backgroundColor: theme.paper, borderRadius: 14, padding: 11 }}><Txt kind="small" color={theme.quiet} style={{ fontSize: 12, lineHeight: 15 }}>How long</Txt><Txt kind="smallStrong">About 2 h</Txt></View><Fake label="Accept the job" /></Rise>}
            {scene === 1 && <Rise style={{ flex: 1, gap: 10 }}><View style={{ height: 180, borderRadius: 18, backgroundColor: theme.blueSoft, overflow: "hidden" }}><Svg width="100%" height="100%" viewBox="0 0 230 180"><Path d="M-10 40 H240 M60 -10 V190 M165 -10 V190 M-10 125 H240" stroke={theme.paper} strokeWidth={11} fill="none" /><Path d="M35 158 V125 H165 V52" stroke="#0b63ce" strokeWidth={6} strokeDasharray="2 11" strokeLinecap="round" fill="none" /><Path d="M165 52 C153 38 147 32 147 23 A18 18 0 0 1 183 23 C183 32 177 38 165 52" fill="#10243a" /></Svg><View style={{ position: "absolute", left: 18, bottom: 6, width: 38, height: 38, borderRadius: 20, backgroundColor: "#ffc83d", alignItems: "center", justifyContent: "center" }}><Truck size={20} color="#10243a" /></View></View><View style={{ flexDirection: "row", gap: 9, alignItems: "center" }}><Pulse color={theme.blue} /><Txt kind="smallStrong">On the way</Txt></View><Fake label="I’m here" /></Rise>}
            {scene === 2 && ["Turn off the water", "Mount the new heater", "Check for leaks"].map((text, index) => <Rise key={text} delay={index * 380} from={12}><View style={{ flexDirection: "row", gap: 9, alignItems: "center", backgroundColor: theme.goodSoft, borderRadius: 14, padding: 10 }}><View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: theme.good, alignItems: "center", justifyContent: "center" }}><Check size={15} color={theme.paper} strokeWidth={3.5} /></View><Txt kind="small" style={{ flex: 1 }}>{text}</Txt></View></Rise>)}
            {scene === 3 && <Rise style={{ flex: 1, gap: 10 }}><View style={{ backgroundColor: "#ffffff", borderRadius: 16, height: 130 }}><Svg width="100%" height="100%" viewBox="0 0 300 120"><Path d="M20 95 H280" stroke="#d3e0eb" /><Path d="M60 88 L64 60 L72 34 L86 28 L96 44 L88 66 L70 78 L92 80 L112 62 L122 78 L138 60 L148 78 L168 58 L178 76 L206 64 L234 74" stroke="#10243a" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" fill="none" /></Svg></View><Txt kind="small">Signed by B. Dodona</Txt><Fake label="Finish the job" /></Rise>}
            {scene === 4 && <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 14 }}><Pop trigger={scene}><View style={{ width: 92, height: 92, borderRadius: 46, backgroundColor: theme.good, alignItems: "center", justifyContent: "center" }}><Check size={52} color={theme.paper} strokeWidth={3} /></View></Pop><Txt kind="head" style={{ textAlign: "center" }}>All is sent</Txt><Txt kind="small" style={{ textAlign: "center" }}>5 entries and the signature. The customer has the report.</Txt></View>}
          </View>
        </View>
      </View>
      <View style={{ flexDirection: "row", gap: 12, alignItems: "center", backgroundColor: theme.paper, borderRadius: 30, paddingVertical: 6, paddingLeft: 18, paddingRight: 6 }}><Txt kind="smallStrong" style={{ minWidth: 214 }}>{scenes[scene]}</Txt>{isWanted && <RoundButton size={40} label={isPaused ? "Go on with the example" : "Stop the example"} icon={(color) => isPaused ? <Play size={18} color={color} /> : <Pause size={18} color={color} />} onPress={() => setIsPaused(!isPaused)} />}</View>
    </View>
  );
}
const Fake = ({ label }: { label: string }) => <View style={{ marginTop: "auto", backgroundColor: "#ffc83d", borderRadius: 24, paddingVertical: 11, alignItems: "center" }}><Txt kind="smallStrong" color="#10243a">{label}</Txt></View>;

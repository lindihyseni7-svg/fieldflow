import { useRouter } from "expo-router";
import CircleCheck from "lucide-react-native/icons/circle-check";
import { useState } from "react";
import { Image, Pressable, ScrollView, View, type ImageSourcePropType } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import board from "../../assets/photos/board.jpg";
import type { Role } from "../core/types";
import { linkTo } from "../platform/link";
import { useStore } from "../store";
import { useTheme } from "../theme";
import { Logo } from "./logo";
import { Rise } from "./motion";
import { PhoneStory } from "./phone-story";
import { photos } from "./photo";
import { SignalToy } from "./signal-toy";
import { Button, Face, Stars, Txt, useIsWide, useTitle, Wrong } from "./ui";
import { useRun } from "./use-run";

const steps: { photo: ImageSourcePropType; title: string; text: string }[] = [
  { photo: photos.drop, title: "A customer asks", text: "On your own page for requests. It is in your list a second later." },
  { photo: photos.van, title: "Somebody drives", text: "The customer sees who comes, and about how long it takes." },
  { photo: photos.boiler, title: "The work gets done", text: "Points, photos and material, also deep in a cellar without a signal." },
  { photo: photos.craft, title: "The report is ready", text: "With times, photos and the signature. The customer gives stars." },
];

export function Welcome() {
  const theme = useTheme();
  const router = useRouter();
  const isWide = useIsWide();
  const { top, bottom } = useSafeAreaInsets();
  const { signIn } = useStore();
  const { busy, problem, run } = useRun();
  const [last, setLast] = useState<Role>("Manager");
  useTitle("Every job, every technician, every place");
  const demo = (role: Role) => { setLast(role); void run(role, () => signIn("demo", { role, offset: -new Date().getTimezoneOffset() })); };
  const go = (mode: string) => router.push({ pathname: "/sign-in", params: { mode } });
  const center = { width: "100%", maxWidth: 1240, alignSelf: "center", paddingHorizontal: isWide ? 36 : 18 } as const;
  const big = { fontSize: isWide ? 48 : 34, lineHeight: isWide ? 51 : 38, letterSpacing: -1.2 } as const;
  const demos = <View style={{ flexDirection: isWide ? "row" : "column", gap: 12 }}><Button label="Try it as the office" isBusy={busy === "Manager"} disabled={busy === "Worker"} onPress={() => demo("Manager")} /><Button tone="dark" label="Try it as a worker" isBusy={busy === "Worker"} disabled={busy === "Manager"} onPress={() => demo("Worker")} style={{ borderWidth: 1, borderColor: theme.edge }} /></View>;
  return (
    <ScrollView style={{ flex: 1, backgroundColor: theme.page }} contentContainerStyle={{ flexGrow: 1, paddingTop: top, paddingBottom: bottom }}>
      <View style={[center, { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 16 }]}><Logo /><Pressable role="link" onPress={() => go("login")} style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: 8 }}><Txt kind="strong">Sign in</Txt></Pressable></View>
      <View role="main">
        <View style={[center, { flexDirection: isWide ? "row" : "column", gap: isWide ? 56 : 30, paddingTop: isWide ? 26 : 10, paddingBottom: isWide ? 80 : 44, alignItems: isWide ? "center" : "stretch" }]}>
          <View style={{ flex: isWide ? 1.05 : undefined, gap: 22 }}>
            <Txt kind="giant" level={1} style={isWide ? { fontSize: 74, lineHeight: 73, letterSpacing: -2.6 } : undefined}>Every job in one plan. Also where the signal ends.</Txt>
            <Txt style={{ fontSize: 20, lineHeight: 30, maxWidth: 540 }} color={theme.quiet}>For teams that repair, install and look after things at the customer. The office plans with a map and a board. The phone keeps working in every cellar.</Txt>
            {demos}
            {problem ? <Wrong>{problem}</Wrong> : <Txt kind="small" color={theme.quiet}>With a made-up company that is deleted after a day. No email needed.</Txt>}
          </View>
          <View style={{ flex: isWide ? 1 : undefined, alignItems: "center", paddingVertical: 34 }}>
            <Image source={photos.technician} alt="A technician works with a tool at a bench" resizeMode="cover" style={{ position: "absolute", top: 0, bottom: 58, left: 0, right: 0, width: "100%", height: undefined, borderRadius: 40 }} />
            <PhoneStory />
          </View>
        </View>

        <View style={{ backgroundColor: theme.navy, paddingVertical: isWide ? 84 : 48 }}><View style={[center, { gap: 28 }]}>
          <View style={{ maxWidth: 720, gap: 12 }}><Txt kind="title" level={2} color="#ffffff" style={big}>Switch the signal off, and go on</Txt><Txt color="#c6d6e6" style={{ fontSize: 19, lineHeight: 28 }}>Try it here. Every entry gets its own number on the phone, so nothing is lost and nothing arrives twice.</Txt></View>
          <SignalToy />
        </View></View>

        <View style={[center, { gap: 28, paddingVertical: isWide ? 84 : 48 }]}>
          <Txt kind="title" level={2} style={big}>From the first call to five stars</Txt>
          <View style={{ flexDirection: isWide ? "row" : "column", gap: 18 }}>{steps.map(({ photo, title, text }, index) => <Rise key={title} delay={index * 90} style={{ flex: isWide ? 1 : undefined }}><View style={{ backgroundColor: theme.paper, borderRadius: 26, overflow: "hidden", flexGrow: 1, flexDirection: isWide ? "column" : "row" }}><Image source={photo} alt="" resizeMode="cover" style={isWide ? { width: "100%", height: 210 } : { width: 118, height: "100%", minHeight: 140 }} /><View style={{ padding: 18, gap: 5, flex: 1 }}><Txt kind="head" level={3}>{title}</Txt><Txt color={theme.quiet}>{text}</Txt></View></View></Rise>)}</View>
        </View>

        <View style={{ backgroundColor: theme.sun, paddingVertical: isWide ? 84 : 48 }}><View style={[center, { flexDirection: isWide ? "row" : "column", gap: isWide ? 50 : 26, alignItems: isWide ? "center" : "stretch" }]}>
          <View style={{ flex: isWide ? 0.8 : undefined, gap: 16 }}>
            <Txt kind="title" level={2} color={theme.navy} style={big}>It says who fits best, and why</Txt>
            <Txt color={theme.navy} style={{ fontSize: 19, lineHeight: 28 }}>FieldFlow looks at skills, tools, free hours and the way there. It shows its reasons, and you decide.</Txt>
            {["Pull a job to a person and a time", "See two jobs at the same time before it is a problem", "Watch the whole day on the map"].map((text) => <View key={text} style={{ flexDirection: "row", gap: 11, alignItems: "center" }}><CircleCheck color={theme.navy} size={23} /><Txt kind="strong" color={theme.navy} style={{ flex: 1 }}>{text}</Txt></View>)}
          </View>
          <View style={{ flex: isWide ? 1.35 : undefined, gap: 8 }}><Image source={board} alt="The board in the office: a column for each person, and the jobs at their hours" resizeMode="cover" style={{ width: "100%", height: undefined, aspectRatio: 1.52, borderRadius: 22 }} /><Txt kind="small" color={theme.navy}>The board of the app, with example data</Txt></View>
        </View></View>

        <View style={[center, { flexDirection: isWide ? "row" : "column", gap: isWide ? 50 : 26, alignItems: isWide ? "center" : "stretch", paddingVertical: isWide ? 84 : 48 }]}>
          <View style={{ flex: isWide ? 1 : undefined }}><Image source={photos.hands} alt="Two hands measure a row of stones" resizeMode="cover" style={{ width: "100%", height: isWide ? 400 : 230, borderRadius: 32 }} />
            <View style={{ position: isWide ? "absolute" : "relative", right: isWide ? -34 : undefined, bottom: isWide ? 30 : undefined, marginTop: isWide ? 0 : -40, alignSelf: "center", backgroundColor: theme.paper, borderRadius: 22, padding: 16, flexDirection: "row", gap: 13, alignItems: "center" }}><Face name="Nora Osmani" size={46} /><View style={{ gap: 3 }}><Stars value={5} /><Txt kind="small">“Quick and clean.”</Txt><Txt kind="small" color={theme.quiet} style={{ fontSize: 13 }}>An example from the demo</Txt></View></View></View>
          <View style={{ flex: isWide ? 1 : undefined, gap: 18, paddingLeft: isWide ? 24 : 0 }}>
            <Txt kind="title" level={2} style={big}>Start with your team today</Txt>
            <Txt color={theme.quiet} style={{ fontSize: 19, lineHeight: 28 }}>Create a team, give the code to your workers, and write the first job. FieldFlow runs in every browser, and the same code builds the app for iOS and Android.</Txt>
            <View style={{ flexDirection: isWide ? "row" : "column", gap: 12 }}><Button tone="blue" label="Create a team" onPress={() => go("team")} /><Button tone="soft" label="Join a team with a code" onPress={() => go("join")} /></View>
            {problem && <View style={{ gap: 8, alignItems: "flex-start" }}><Wrong>{problem}</Wrong><Button small tone="soft" label="Try the demo again" onPress={() => demo(last)} /></View>}
          </View>
        </View>
      </View>
      <View role="contentinfo" style={{ marginTop: "auto", borderTopWidth: 1, borderColor: theme.line }}><View style={[center, { paddingVertical: 20, flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 12 }]}><Txt kind="small">Built by <Txt kind="small" style={{ textDecorationLine: "underline" }} {...linkTo("https://arlindhyseni.online")}>Arlind Hyseni</Txt></Txt><Txt kind="small" role="link" onPress={() => router.push("/credits")} style={{ textDecorationLine: "underline" }}>Photos and maps</Txt></View></View>
    </ScrollView>
  );
}

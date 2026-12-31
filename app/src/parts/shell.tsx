import { usePathname, useRouter, type Href } from "expo-router";
import ArrowLeft from "lucide-react-native/icons/arrow-left";
import Bell from "lucide-react-native/icons/bell";
import Boxes from "lucide-react-native/icons/boxes";
import CalendarDays from "lucide-react-native/icons/calendar-days";
import ChartColumn from "lucide-react-native/icons/chart-column";
import CloudOff from "lucide-react-native/icons/cloud-off";
import ContactRound from "lucide-react-native/icons/contact-round";
import House from "lucide-react-native/icons/house";
import LayoutGrid from "lucide-react-native/icons/layout-grid";
import ListChecks from "lucide-react-native/icons/list-checks";
import MapIcon from "lucide-react-native/icons/map";
import Plus from "lucide-react-native/icons/plus";
import UserRound from "lucide-react-native/icons/user-round";
import Users from "lucide-react-native/icons/users";
import { useEffect, type ReactNode } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { newsOf, wordsFor } from "../core/news";
import { useStore } from "../store";
import { useTheme } from "../theme";
import { Logo } from "./logo";
import { Rise } from "./motion";
import { Button, Face, styles, Tap, Txt, useIsWide, useTitle } from "./ui";

const home = ["/", "Today", House] as const, plan = ["/plan", "Dispatch", CalendarDays] as const, jobs = ["/jobs", "Jobs", ListChecks] as const, map = ["/map", "Map", MapIcon] as const, customers = ["/customers", "Customers", ContactRound] as const, team = ["/team", "Team", Users] as const, devices = ["/devices", "Devices", Boxes] as const, reports = ["/reports", "Reports", ChartColumn] as const, me = ["/me", "Me", UserRound] as const, more = ["/me", "More", LayoutGrid] as const;
const pages = { office: [home, plan, jobs, customers, devices, team, reports], pocket: [home, plan, jobs, customers, more], worker: [home, map, me] };

/** The frame around every page: a list at the side on a computer, and a bar for the thumb on a phone. */
export function Shell({ title, kicker, lead, actions, children, footer, isBack = false, width = 1080 }: { title: string; kicker?: ReactNode; lead?: ReactNode; actions?: ReactNode; children: ReactNode; footer?: ReactNode; isBack?: boolean; width?: number }) {
  const theme = useTheme();
  const router = useRouter();
  const isWide = useIsWide();
  const { top, bottom } = useSafeAreaInsets();
  const { me: person } = useStore();
  useTitle(title);
  const center = { width: "100%", maxWidth: width, alignSelf: "center", paddingHorizontal: isWide ? 36 : 18 } as const;
  return (
    <View style={{ flex: 1, flexDirection: "row", backgroundColor: theme.page }}>
      {isWide && person && <Side />}
      <View style={{ flex: 1 }}>
        <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, paddingTop: top }}>
          <SyncBar />
          <Fresh />
          <View role="main" style={[center, { paddingTop: isWide ? 32 : 16, paddingBottom: 36, gap: 20, flex: 1 }]}>
            <View style={{ gap: 12 }}>
              {(isBack || !isWide) && <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 44 }}>
                {isBack ? <Tap role="link" onPress={() => router.canGoBack() ? router.back() : router.replace("/")} style={{ flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44, paddingRight: 16 }}><ArrowLeft color={theme.ink} size={22} /><Txt kind="strong">Back</Txt></Tap> : <Logo />}
                {!isWide && !isBack && person && <NewsButton />}
              </View>}
              <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "flex-end", justifyContent: "space-between", gap: 14 }}>
                <View style={{ gap: 4, flexShrink: 1 }}>{typeof kicker === "string" ? <Txt kind="strong" color={theme.quiet}>{kicker}</Txt> : kicker}<Txt kind="title" level={1} style={isWide ? { fontSize: 42, lineHeight: 46 } : undefined}>{title}</Txt>{typeof lead === "string" ? <Txt color={theme.quiet}>{lead}</Txt> : lead}</View>
                {actions && <View style={styles.row}>{actions}</View>}
              </View>
            </View>
            {children}
          </View>
        </ScrollView>
        {!isWide && (footer ? <View style={{ backgroundColor: theme.paper, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 18, paddingTop: 14, paddingBottom: 14 + bottom, borderTopWidth: 1, borderColor: theme.line }}>{footer}</View> : person && !isBack && <Tabs bottom={bottom} />)}
      </View>
    </View>
  );
}

function Side() {
  const theme = useTheme();
  const router = useRouter();
  const { me: person, jobs: all } = useStore();
  const isManager = person!.role === "Manager";
  const free = all.filter(({ status, memberId }) => status === "Open" && !memberId).length;
  return (
    <View style={{ width: 250, backgroundColor: theme.paper, padding: 18, gap: 22, borderRightWidth: 1, borderColor: theme.line }}>
      <View style={{ paddingLeft: 8, paddingTop: 6, flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}><Logo /><NewsButton /></View>
      {isManager && <Button label="New job" icon={(color) => <Plus color={color} size={20} strokeWidth={2.6} />} onPress={() => router.push("/job/edit")} />}
      <View role="navigation" aria-label="Main" style={{ gap: 4, flex: 1 }}>{(isManager ? pages.office : pages.worker.slice(0, 2)).map((page) => <Entry key={page[0]} page={page} count={page === plan ? free : 0} />)}</View>
      <Tap role="link" onPress={() => router.push("/me")} style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 8, borderRadius: 16 }}><Face name={person!.name} /><View style={{ flex: 1 }}><Txt kind="smallStrong" numberOfLines={1}>{person!.name}</Txt><Txt kind="small" color={theme.quiet} numberOfLines={1}>{person!.team}</Txt></View></Tap>
    </View>
  );
}

/** The bell, with the number of things that nobody has looked at. */
function NewsButton() {
  const theme = useTheme();
  const router = useRouter();
  const { me: person, jobs: all, seenUntil } = useStore();
  const count = newsOf(all, person!).filter(({ event }) => event.at > seenUntil).length;
  return <Tap role="link" aria-label={count ? `News, ${count} new` : "News"} onPress={() => router.push("/news")} style={{ width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center", backgroundColor: theme.soft }}><Bell color={theme.ink} size={22} />{count > 0 && <View style={{ position: "absolute", top: -3, right: -3, minWidth: 22, borderRadius: 11, paddingHorizontal: 5, backgroundColor: theme.sun, alignItems: "center" }}><Txt kind="smallStrong" color={theme.navy} style={{ fontSize: 13, lineHeight: 22 }}>{count}</Txt></View>}</Tap>;
}

/** Something has just happened somewhere else. It goes away by itself. */
function Fresh() {
  const theme = useTheme();
  const router = useRouter();
  const { fresh, hideFresh } = useStore();
  useEffect(() => { if (!fresh) return; const timer = setTimeout(hideFresh, 9000); return () => clearTimeout(timer); }, [fresh, hideFresh]);
  return <View role="status" aria-label="News">{fresh && <Rise from={-30} key={fresh.event.id}><Tap role="link" onPress={() => { hideFresh(); router.push({ pathname: "/job/[id]", params: { id: fresh.job.id } }); }} style={{ margin: 12, marginBottom: 0, backgroundColor: theme.sun, borderRadius: 18, paddingHorizontal: 16, paddingVertical: 12, flexDirection: "row", gap: 12, alignItems: "center" }}><Bell color={theme.navy} size={21} /><View style={{ flex: 1 }}><Txt kind="strong" color={theme.navy} numberOfLines={2}>{fresh.event.by} {wordsFor(fresh.event)}</Txt><Txt kind="small" color={theme.navy}>{fresh.job.title}</Txt></View></Tap></Rise>}</View>;
}

type Entries = (typeof pages)[keyof typeof pages][number];
function Entry({ page: [to, label, Icon], count }: { page: Entries; count: number }) {
  const theme = useTheme();
  const router = useRouter();
  const path = usePathname();
  const isHere = path === to || to === "/devices" && path.startsWith("/device");
  const color = isHere ? theme.white : theme.ink;
  return <Tap role="link" aria-current={isHere ? "page" : undefined} onPress={() => router.replace(to as Href)} style={{ flexDirection: "row", alignItems: "center", gap: 13, minHeight: 48, paddingHorizontal: 14, borderRadius: 16, backgroundColor: isHere ? theme.blue : "transparent" }}><Icon color={color} size={21} /><Txt kind="strong" color={color} style={{ flex: 1 }}>{label}</Txt>{count > 0 && <View style={{ backgroundColor: theme.sun, minWidth: 24, borderRadius: 12, paddingHorizontal: 7, alignItems: "center" }}><Txt kind="smallStrong" color={theme.navy}>{count}</Txt></View>}</Tap>;
}

function Tabs({ bottom }: { bottom: number }) {
  const theme = useTheme();
  const router = useRouter();
  const path = usePathname();
  const { me: person } = useStore();
  return (
    <View role="navigation" aria-label="Main" style={{ flexDirection: "row", backgroundColor: theme.paper, paddingHorizontal: 8, paddingTop: 8, paddingBottom: 8 + bottom, borderTopWidth: 1, borderColor: theme.line }}>
      {(person!.role === "Manager" ? pages.pocket : pages.worker).map(([to, label, Icon]) => {
        const isHere = path === to;
        return <Tap key={to} role="link" aria-current={isHere ? "page" : undefined} onPress={() => router.replace(to as Href)} style={{ flex: 1, alignItems: "center", gap: 2 }}><View style={{ paddingHorizontal: 18, paddingVertical: 5, borderRadius: 18, backgroundColor: isHere ? theme.sun : "transparent" }}><Icon color={isHere ? theme.navy : theme.ink} size={22} /></View><Txt kind={isHere ? "smallStrong" : "small"} style={{ fontSize: 12.5, lineHeight: 17 }}>{label}</Txt></Tap>;
      })}
    </View>
  );
}

/** Says honestly what is not at the office yet. */
export function SyncBar() {
  const theme = useTheme();
  const { isOffline, waiting, refused, forgetRefused } = useStore();
  return (
    <View role="status" style={{ gap: 10, paddingHorizontal: 12 }}>
      {(isOffline || waiting.length > 0) && <View style={{ marginTop: 10, backgroundColor: theme.navy, borderRadius: 18, borderWidth: 1, borderColor: theme.line, paddingHorizontal: 16, paddingVertical: 10, flexDirection: "row", gap: 12, alignItems: "center" }}><CloudOff color={theme.sun} size={21} /><Txt kind="small" color="#ffffff" style={{ flex: 1 }}>{isOffline ? "The office can’t be reached. You can go on working." : "Sending…"}{waiting.length > 0 ? ` ${waiting.length} ${waiting.length === 1 ? "entry waits" : "entries wait"} on this phone.` : ""}</Txt></View>}
      {refused.length > 0 && <View style={{ marginTop: 10, backgroundColor: theme.badSoft, borderRadius: 18, padding: 16, gap: 8 }}>
        <Txt kind="head" color={theme.bad}>The office could not take this</Txt>
        {refused.map(({ action, job, reason }) => <Txt key={action.id}><Txt kind="strong">{job}: </Txt>{reason}{action.text ? ` You wrote: “${action.text}”` : ""}</Txt>)}
        <Button small tone="dark" label="I have read it" onPress={forgetRefused} style={{ alignSelf: "flex-start" }} />
      </View>}
    </View>
  );
}

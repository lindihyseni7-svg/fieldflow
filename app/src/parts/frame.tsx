import { usePathname, useRouter } from "expo-router";
import CircleUserRound from "lucide-react-native/icons/circle-user-round";
import ClipboardList from "lucide-react-native/icons/clipboard-list";
import CloudOff from "lucide-react-native/icons/cloud-off";
import Users from "lucide-react-native/icons/users";
import { Pressable, View } from "react-native";
import { useStore } from "../store";
import { useTheme } from "../theme";
import { styles, Txt } from "./ui";

/** Says honestly what is not at the office yet. */
export function SyncBar() {
  const theme = useTheme();
  const { isOffline, waiting, refused, forgetRefused } = useStore();
  return (
    <View role="status">
      {(isOffline || waiting > 0) && <View style={{ backgroundColor: theme.black }}><View style={[styles.center, styles.row, { paddingVertical: 10, flexWrap: "nowrap" }]}><CloudOff color="#ffffff" size={22} /><Txt color="#ffffff" style={{ flex: 1 }}>{isOffline ? "The office can’t be reached. You can go on working." : "Sending…"}{waiting > 0 ? ` ${waiting} ${waiting === 1 ? "entry waits" : "entries wait"} on this phone.` : ""}</Txt></View></View>}
      {refused.length > 0 && <View style={{ backgroundColor: theme.paper, borderBottomWidth: 4, borderColor: theme.bad }}><View style={[styles.center, { paddingVertical: 14, gap: 8 }]}>
        <Txt kind="sign" color={theme.bad}>The office could not take this</Txt>
        {refused.map(({ action, job, reason }) => <Txt key={action.id}><Txt kind="strong">{job}: </Txt>{reason}{action.text ? ` You wrote: “${action.text}”` : ""}</Txt>)}
        <Pressable role="button" onPress={forgetRefused} style={{ paddingVertical: 8 }}><Txt kind="strong" style={{ textDecorationLine: "underline" }}>I have read it</Txt></Pressable>
      </View></View>}
    </View>
  );
}

export function Tabs() {
  const theme = useTheme();
  const router = useRouter();
  const path = usePathname();
  const { me } = useStore();
  const tabs = [["/", "Jobs", ClipboardList] as const, ...(me?.role === "Manager" ? [["/team", "Team", Users] as const] : []), ["/me", "Me", CircleUserRound] as const];
  return (
    <View role="navigation" aria-label="Main" style={[styles.center, { flexDirection: "row", paddingHorizontal: 0 }]}>
      {tabs.map(([to, label, Icon]) => {
        const isHere = path === to;
        return <Pressable key={to} role="link" aria-current={isHere ? "page" : undefined} onPress={() => router.replace(to)} style={{ flex: 1, alignItems: "center", paddingTop: 8, paddingBottom: 8, borderTopWidth: 6, borderColor: isHere ? theme.orange : "transparent" }}><Icon color={theme.ink} size={24} /><Txt kind="small" style={isHere ? { fontFamily: "Barlow-Bold" } : undefined}>{label}</Txt></Pressable>;
      })}
    </View>
  );
}

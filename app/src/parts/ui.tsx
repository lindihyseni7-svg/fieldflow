import Check from "lucide-react-native/icons/check";
import Droplets from "lucide-react-native/icons/droplets";
import Flame from "lucide-react-native/icons/flame";
import Star from "lucide-react-native/icons/star";
import Wrench from "lucide-react-native/icons/wrench";
import Zap from "lucide-react-native/icons/zap";
import { useEffect, type ReactNode } from "react";
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, TextInput, useWindowDimensions, View, type PressableProps, type StyleProp, type TextInputProps, type TextProps, type TextStyle, type ViewStyle } from "react-native";
import { stateOf, type State } from "../core/state";
import type { Job, JobType } from "../core/types";
import { linkTo } from "../platform/link";
import { fonts, useTheme } from "../theme";

export const useIsWide = () => useWindowDimensions().width >= 1000;

type Kind = "text" | "strong" | "small" | "smallStrong" | "head" | "title" | "giant";
const sizes: Record<Kind, TextStyle> = {
  text: { fontFamily: fonts.text, fontSize: 17, lineHeight: 25 }, strong: { fontFamily: fonts.strong, fontSize: 17, lineHeight: 24 }, small: { fontFamily: fonts.text, fontSize: 15, lineHeight: 21 }, smallStrong: { fontFamily: fonts.strong, fontSize: 15, lineHeight: 21 },
  head: { fontFamily: fonts.head, fontSize: 22, lineHeight: 27, letterSpacing: -0.3 }, title: { fontFamily: fonts.head, fontSize: 34, lineHeight: 38, letterSpacing: -0.8 }, giant: { fontFamily: fonts.head, fontSize: 46, lineHeight: 47, letterSpacing: -1.6 },
};
export function Txt({ kind = "text", color, style, level, ...rest }: { kind?: Kind; color?: string; level?: number } & TextProps) {
  const theme = useTheme();
  return <Text {...(level ? { role: "heading" as const, "aria-level": level } : {})} style={[sizes[kind], { color: color ?? theme.ink }, style]} {...rest} />;
}

const soft = Platform.OS === "web" ? { transitionProperty: "transform, background-color, box-shadow", transitionDuration: "160ms" } as object : undefined;
/** Everything that people press answers in the same way: it gives way a little. */
export function Tap({ style, lift = false, ...rest }: Omit<PressableProps, "style"> & { style?: StyleProp<ViewStyle>; lift?: boolean; to?: never }) {
  return <Pressable {...rest} style={(state) => { const { pressed, hovered } = state as { pressed: boolean; hovered?: boolean }; return [style, soft, { transform: [{ scale: pressed ? 0.975 : 1 }, { translateY: lift && hovered && !pressed ? -3 : 0 }] }]; }} />;
}

export function Button({ label, onPress, to, tone = "main", icon, isBusy = false, disabled = false, style, small = false }: { label: string; onPress?: () => void; to?: string; tone?: "main" | "blue" | "dark" | "soft" | "bad"; icon?: (color: string) => ReactNode; isBusy?: boolean; disabled?: boolean; small?: boolean; style?: StyleProp<ViewStyle> }) {
  const theme = useTheme();
  const [back, front] = { main: [theme.sun, theme.navy], blue: [theme.blue, theme.white], dark: [theme.navy, theme.white], soft: [theme.blueSoft, theme.accent === "#0a58b8" ? "#0a4a99" : "#c5dfff"], bad: [theme.badSoft, theme.bad] }[tone] as [string, string];
  const off = disabled || isBusy;
  return (
    <Tap role="button" aria-disabled={off || undefined} aria-busy={isBusy || undefined} disabled={off} onPress={onPress} {...(to ? linkTo(to) : {})} style={[styles.button, small && styles.small, { backgroundColor: back, opacity: disabled ? 0.5 : 1 }, style]}>
      {isBusy ? <ActivityIndicator color={front} /> : icon?.(front)}
      <Text style={[small ? sizes.smallStrong : sizes.strong, { color: front, textAlign: "center", flexShrink: 1 }]}>{label}</Text>
    </Tap>
  );
}

export function RoundButton({ label, icon, onPress, size = 46, style }: { label: string; icon: (color: string) => ReactNode; onPress: () => void; size?: number; style?: StyleProp<ViewStyle> }) {
  const theme = useTheme();
  return <Tap role="button" aria-label={label} onPress={onPress} style={[{ width: size, height: size, borderRadius: size, alignItems: "center", justifyContent: "center", backgroundColor: theme.paper, borderWidth: 1.5, borderColor: theme.line }, style]}>{icon(theme.ink)}</Tap>;
}

export function Field({ label, hint, style, isHidden = false, ...rest }: { label: string; hint?: string; isHidden?: boolean } & TextInputProps) {
  const theme = useTheme();
  return (
    <View style={{ gap: 6 }}>
      {!isHidden && <Txt kind="smallStrong">{label}</Txt>}
      <TextInput aria-label={label} placeholderTextColor={theme.quiet} {...rest} style={[sizes.text, styles.input, { color: theme.ink, backgroundColor: theme.paper, borderColor: theme.edge }, rest.multiline && { minHeight: 110, textAlignVertical: "top" }, style]} />
      {hint && <Txt kind="small" color={theme.quiet}>{hint}</Txt>}
    </View>
  );
}

export function Choice({ label, isChosen, onPress, icon, note, role = "radio" }: { label: string; isChosen: boolean; onPress: () => void; icon?: (color: string) => ReactNode; note?: string; role?: "radio" | "button" }) {
  const theme = useTheme();
  const color = isChosen ? theme.white : theme.ink;
  return (
    <Tap role={role} aria-checked={role === "radio" ? isChosen : undefined} aria-label={note ? `${label}, ${note}` : label} onPress={onPress} style={[styles.choice, { borderColor: isChosen ? theme.blue : theme.line, backgroundColor: isChosen ? theme.blue : theme.paper }]}>
      {icon?.(color)}<View><Txt kind="smallStrong" color={color}>{label}</Txt>{note && <Txt kind="small" color={isChosen ? theme.white : theme.quiet} style={{ fontSize: 13, lineHeight: 16 }}>{note}</Txt>}</View>
    </Tap>
  );
}

export function Switch({ label, isOn, onChange, note }: { label: string; isOn: boolean; onChange: (isOn: boolean) => void; note?: string }) {
  const theme = useTheme();
  return (
    <Tap role="switch" aria-checked={isOn} aria-label={label} onPress={() => onChange(!isOn)} style={{ flexDirection: "row", alignItems: "center", gap: 14, minHeight: 48 }}>
      <View style={{ width: 54, height: 32, borderRadius: 20, padding: 3, backgroundColor: isOn ? theme.blue : theme.edge, alignItems: isOn ? "flex-end" : "flex-start" }}><View style={{ width: 26, height: 26, borderRadius: 20, backgroundColor: theme.white }} /></View>
      <View style={{ flex: 1 }}><Txt kind="strong">{label}</Txt>{note && <Txt kind="small" color={theme.quiet}>{note}</Txt>}</View>
    </Tap>
  );
}

export function Card({ children, title, action, style, color }: { children: ReactNode; title?: string; action?: ReactNode; style?: StyleProp<ViewStyle>; color?: string }) {
  const theme = useTheme();
  return <View style={[{ backgroundColor: color ?? theme.paper, borderRadius: 22, padding: 20, gap: 14 }, style]}>{title && <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}><Txt kind="head" level={2} style={{ flexShrink: 1 }}>{title}</Txt>{action}</View>}{children}</View>;
}

export const Wrong = ({ children }: { children?: string | null }) => { const theme = useTheme(); return children ? <View role="alert" style={{ backgroundColor: theme.badSoft, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 12 }}><Txt color={theme.bad}>{children}</Txt></View> : null; };

export const typeNames: Record<JobType, string> = { Water: "Water", Heating: "Heating", Electric: "Electric", Other: "Other" };
export const typeIcons = { Water: Droplets, Heating: Flame, Electric: Zap, Other: Wrench };
export function TypeIcon({ type, size = 46 }: { type: JobType; size?: number }) {
  const [back, front] = useTheme().types[type];
  const Icon = typeIcons[type];
  return <View role="img" aria-label={typeNames[type]} style={{ width: size, height: size, borderRadius: size * 0.32, backgroundColor: back, alignItems: "center", justifyContent: "center" }}><Icon color={front} size={size * 0.52} strokeWidth={2.2} /></View>;
}

const faces = [["#cfe4ff", "#0a4180"], ["#ffdccd", "#8a2b07"], ["#d3f1e1", "#0b5638"], ["#e7dffc", "#47328b"], ["#ffeab0", "#624300"]] as const;
/** The first letters of a name. The same person always has the same colour. */
export function Face({ name, size = 42 }: { name: string; size?: number }) {
  const [back, front] = faces[[...name].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % faces.length]!;
  return <View aria-hidden style={{ width: size, height: size, borderRadius: size, backgroundColor: back, alignItems: "center", justifyContent: "center" }}><Text style={{ fontFamily: fonts.strong, fontSize: size * 0.38, color: front }}>{name.split(" ").map((part) => part[0]).slice(0, 2).join("").toUpperCase()}</Text></View>;
}

export function Stars({ value, size = 18 }: { value: number; size?: number }) {
  const theme = useTheme();
  const color = theme.page === "#0a1521" ? theme.sun : "#c98500";
  return <View role="img" aria-label={`${Number(value.toFixed(1))} of 5 stars`} style={{ flexDirection: "row", gap: 2 }}>{[1, 2, 3, 4, 5].map((one) => <Star key={one} size={size} color={color} fill={one <= Math.round(value) ? color : "transparent"} />)}</View>;
}

export function Badge({ label, tone = "quiet", icon }: { label: string; tone?: "quiet" | "good" | "blue" | "sun" | "bad"; icon?: ReactNode }) {
  const theme = useTheme();
  const [back, front] = { quiet: [theme.soft, theme.quiet], good: [theme.goodSoft, theme.good], blue: [theme.blueSoft, theme.accent], sun: [theme.sun, theme.navy], bad: [theme.badSoft, theme.bad] }[tone] as [string, string];
  return <View style={{ flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: back, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4, alignSelf: "flex-start", marginVertical: "auto" }}>{icon}<Text style={{ fontFamily: fonts.strong, fontSize: 13, lineHeight: 18, color: front }}>{label}</Text></View>;
}
const tones: Record<State, "quiet" | "good" | "blue" | "sun" | "bad"> = { Request: "sun", New: "bad", Assigned: "quiet", Accepted: "blue", "On the way": "sun", Arrived: "blue", Working: "blue", "Waits for parts": "sun", "Waits for the customer": "sun", Done: "good", Cancelled: "bad" };
export function Status({ job }: { job: Job }) {
  const theme = useTheme();
  const state = stateOf(job);
  return <Badge label={state} tone={tones[state]} icon={state === "Done" ? <Check size={14} color={theme.good} strokeWidth={3} /> : undefined} />;
}

export function useTitle(title: string) { useEffect(() => { if (Platform.OS === "web") document.title = `${title} – FieldFlow`; }, [title]); }

export const styles = StyleSheet.create({
  button: { minHeight: 56, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 30, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 }, small: { minHeight: 44, paddingHorizontal: 17, paddingVertical: 8, gap: 8 },
  input: { borderWidth: 1.5, borderRadius: 14, paddingHorizontal: 15, paddingVertical: 12, minHeight: 52 }, choice: { borderWidth: 1.5, borderRadius: 24, minHeight: 46, paddingHorizontal: 16, paddingVertical: 6, flexDirection: "row", alignItems: "center", gap: 8 },
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 10 },
});

import { useEffect, useId, type ReactNode } from "react";
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View, type StyleProp, type TextInputProps, type TextProps, type TextStyle, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, Path, Pattern, Rect } from "react-native-svg";
import { linkTo } from "../platform/link";
import { fonts, useTheme } from "../theme";

export const useIsWide = () => useWindowDimensions().width >= 1000;

type Kind = "text" | "strong" | "small" | "sign" | "title" | "giant";
const sizes: Record<Kind, TextStyle> = {
  text: { fontFamily: fonts.text, fontSize: 17, lineHeight: 25 }, strong: { fontFamily: fonts.strong, fontSize: 17, lineHeight: 24 }, small: { fontFamily: fonts.text, fontSize: 15, lineHeight: 21 },
  sign: { fontFamily: fonts.sign, fontSize: 24, lineHeight: 27 }, title: { fontFamily: fonts.sign, fontSize: 38, lineHeight: 40 }, giant: { fontFamily: fonts.sign, fontSize: 68, lineHeight: 65 },
};
export function Txt({ kind = "text", color, style, level, ...rest }: { kind?: Kind; color?: string; level?: number } & TextProps) {
  const theme = useTheme();
  return <Text {...(level ? { role: "heading" as const, "aria-level": level } : {})} style={[sizes[kind], { color: color ?? theme.ink }, style]} {...rest} />;
}

export function Button({ label, onPress, to, tone = "main", icon, isBusy = false, disabled = false, style, small = false }: { label: string; onPress?: () => void; to?: string; tone?: "main" | "dark" | "line" | "bad"; icon?: ReactNode; isBusy?: boolean; disabled?: boolean; small?: boolean; style?: StyleProp<ViewStyle> }) {
  const theme = useTheme();
  const colors = { main: [theme.orange, theme.black, theme.orange], dark: [theme.black, "#ffffff", theme.black], line: ["transparent", theme.ink, theme.ink], bad: ["transparent", theme.bad, theme.bad] }[tone];
  const off = disabled || isBusy;
  return (
    <Pressable role="button" aria-disabled={off || undefined} aria-busy={isBusy || undefined} disabled={off} onPress={onPress} {...(to ? linkTo(to) : {})}
      style={({ pressed }) => [styles.button, small && styles.small, { backgroundColor: colors[0], borderColor: colors[2], opacity: disabled ? 0.45 : pressed ? 0.75 : 1 }, style]}>
      {isBusy ? <ActivityIndicator color={colors[1]} /> : icon}
      <Text style={[small ? sizes.strong : sizes.sign, { color: colors[1], textAlign: "center", flexShrink: 1 }]}>{label}</Text>
    </Pressable>
  );
}

export function Field({ label, hint, style, ...rest }: { label: string; hint?: string } & TextInputProps) {
  const theme = useTheme();
  return (
    <View style={{ gap: 6 }}>
      <Txt kind="strong">{label}</Txt>
      <TextInput aria-label={label} placeholderTextColor={theme.quiet} {...rest} style={[sizes.text, styles.input, { color: theme.ink, backgroundColor: theme.paper, borderColor: theme.quiet }, rest.multiline && { minHeight: 110, textAlignVertical: "top" }, style]} />
      {hint && <Txt kind="small" color={theme.quiet}>{hint}</Txt>}
    </View>
  );
}

export function Choice({ label, isChosen, onPress }: { label: string; isChosen: boolean; onPress: () => void }) {
  const theme = useTheme();
  return <Pressable role="radio" aria-checked={isChosen} onPress={onPress} style={[styles.choice, { borderColor: isChosen ? theme.orange : theme.line, backgroundColor: isChosen ? theme.orange : theme.paper }]}><Txt kind="strong" color={isChosen ? theme.black : theme.ink}>{label}</Txt></Pressable>;
}

export const Wrong = ({ children }: { children?: string | null }) => { const theme = useTheme(); return children ? <View role="alert" style={{ borderLeftWidth: 6, borderColor: theme.bad, paddingLeft: 12 }}><Txt color={theme.bad}>{children}</Txt></View> : null; };

/** The stripes of a road works sign. They mean: here is somebody working. */
export function Stripes({ height = 12 }: { height?: number }) {
  // Two pages can be there at once, and a pattern of a hidden page draws nothing.
  const id = useId().replace(/\W/g, "");
  return (
    <View aria-hidden style={{ height, backgroundColor: "#ff6a13", overflow: "hidden" }}>
      <Svg width="100%" height={height}><Defs><Pattern id={id} width={28} height={28} patternUnits="userSpaceOnUse"><Path d="M0 28 L14 0 H28 L14 28 Z" fill="#15130f" /></Pattern></Defs><Rect width="100%" height={height} fill={`url(#${id})`} /></Svg>
    </View>
  );
}

/** A page with an orange head. */
export function Page({ title, head, bar, children, footer }: { title: string; head: ReactNode; bar?: ReactNode; children: ReactNode; footer?: ReactNode }) {
  const theme = useTheme();
  const { top, bottom } = useSafeAreaInsets();
  useTitle(title);
  return (
    <View style={{ flex: 1, backgroundColor: theme.page }}>
      <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1 }}>
        <View style={{ backgroundColor: theme.orange, paddingTop: top }}><View style={[styles.center, { paddingVertical: 18, gap: 6 }]}>{head}</View></View>
        {bar}
        <View role="main" style={[styles.center, { paddingVertical: 22, gap: 22, flex: 1 }]}>{children}</View>
      </ScrollView>
      {footer && <View style={{ backgroundColor: theme.paper, borderTopWidth: 2, borderColor: theme.ink, paddingBottom: bottom }}>{footer}</View>}
    </View>
  );
}
export function useTitle(title: string) { useEffect(() => { if (Platform.OS === "web") document.title = `${title} – FieldFlow`; }, [title]); }

export const styles = StyleSheet.create({
  button: { minHeight: 60, paddingHorizontal: 22, paddingVertical: 12, borderWidth: 3, borderRadius: 4, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 12 }, small: { minHeight: 46, paddingHorizontal: 14, paddingVertical: 6, borderWidth: 2 },
  input: { borderWidth: 2, borderRadius: 4, paddingHorizontal: 14, paddingVertical: 12, minHeight: 54 }, choice: { borderWidth: 2, borderRadius: 4, minHeight: 48, paddingHorizontal: 14, justifyContent: "center" },
  center: { width: "100%", maxWidth: 760, alignSelf: "center", paddingHorizontal: 18 }, row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 12 },
});

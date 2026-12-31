import { View } from "react-native";
import Svg, { Path, Rect } from "react-native-svg";
import { useTheme } from "../theme";
import { Txt } from "./ui";

/** A place on the map, with the work done. */
export const Mark = ({ size = 34 }: { size?: number }) => <Svg width={size} height={size} viewBox="0 0 48 48"><Rect width="48" height="48" rx="14" fill="#ffc83d" /><Path d="M24 40 C15 30 11 25 11 19.5 A13 13 0 0 1 37 19.5 C37 25 33 30 24 40 Z" fill="#10243a" /><Path d="M18 19.5 L22.5 24 L30.5 15.5" stroke="#ffc83d" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" fill="none" /></Svg>;
export function Logo({ color }: { color?: string }) {
  const theme = useTheme();
  return <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}><View aria-hidden><Mark /></View><Txt kind="head" color={color ?? theme.ink}>FieldFlow</Txt></View>;
}

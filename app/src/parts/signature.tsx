import { useState } from "react";
import { View, type GestureResponderEvent } from "react-native";
import Svg, { Path } from "react-native-svg";
import { useTheme } from "../theme";

/** The lines are saved for a field of 300 x 120, so they look the same on every screen. */
export function SignatureField({ value, onChange }: { value: string; onChange: (change: (old: string) => string) => void }) {
  const theme = useTheme();
  const [width, setWidth] = useState(300);
  const add = (letter: "M" | "L") => ({ nativeEvent: { locationX, locationY } }: GestureResponderEvent) => {
    const fit = (part: number, most: number) => Math.round(Math.min(most, Math.max(0, (part / width) * 300)) * 10) / 10;
    // The old value comes from React, because the finger moves faster than the screen is drawn.
    onChange((old) => old.length < 19_000 ? `${old}${old ? " " : ""}${letter}${fit(locationX, 300)} ${fit(locationY, 120)}` : old);
  };
  return (
    <View onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderTerminationRequest={() => false} onResponderGrant={add("M")} onResponderMove={add("L")} role="img" aria-label={value ? "Signature" : "Field for the signature. Writing the name is enough if you can’t draw."} onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
      style={[{ aspectRatio: 300 / 120, backgroundColor: "#ffffff", borderWidth: 2, borderColor: theme.quiet, borderRadius: 4, overflow: "hidden" }, { touchAction: "none", cursor: "crosshair", userSelect: "none" } as object]}>
      <View pointerEvents="none" style={{ flex: 1 }}><SignatureLines path={value} /></View>
    </View>
  );
}

export const SignatureLines = ({ path }: { path: string }) => <Svg width="100%" height="100%" viewBox="0 0 300 120"><Path d="M20 95 H280" stroke="#c5cacd" strokeWidth={1} /><Path d={path || "M0 0"} stroke="#15130f" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" fill="none" /></Svg>;

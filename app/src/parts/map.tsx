import Minus from "lucide-react-native/icons/minus";
import Plus from "lucide-react-native/icons/plus";
import { useMemo, useState } from "react";
import { Image, PanResponder, Platform, View, type StyleProp, type ViewStyle } from "react-native";
import Svg, { Path } from "react-native-svg";
import { fit, spotOf, tilesFor, worldSize, type Spot } from "../core/tiles";
import type { JobType, Member } from "../core/types";
import { linkTo } from "../platform/link";
import { useTheme } from "../theme";
import { Face, Tap, Txt, typeIcons } from "./ui";

export type Pin = { id: string; latitude: number; longitude: number; label: string; type: JobType; isDone?: boolean };
/** A small map of OpenStreetMap. Without a connection, the pins are still at the right places. */
export function MapView({ pins, people = [], chosen, onChoose, style, isStill = false }: { pins: Pin[]; people?: Member[]; chosen?: string | null; onChoose?: (id: string) => void; style?: StyleProp<ViewStyle>; isStill?: boolean }) {
  const theme = useTheme();
  const [size, setSize] = useState({ width: 0, height: 0 });
  /** Null: show all pins. People who move the map decide for themselves. */
  const [view, setView] = useState<{ center: Spot; zoom: number } | null>(null);
  const [slide, setSlide] = useState({ x: 0, y: 0 });
  const base = view ?? fit([...pins, ...people.flatMap(({ latitude, longitude }) => latitude !== null && longitude !== null ? [{ latitude, longitude }] : [])].map(({ latitude, longitude }) => spotOf(latitude, longitude)), size.width, size.height);
  const world = worldSize(base.zoom);
  const center = { x: base.center.x - slide.x / world, y: Math.min(1, Math.max(0, base.center.y - slide.y / world)) };
  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, { dx, dy }) => Math.abs(dx) + Math.abs(dy) > 5,
    onPanResponderMove: (_, { dx, dy }) => setSlide({ x: dx, y: dy }),
    onPanResponderRelease: (_, { dx, dy }) => { setView({ center: { x: base.center.x - dx / world, y: Math.min(1, Math.max(0, base.center.y - dy / world)) }, zoom: base.zoom }); setSlide({ x: 0, y: 0 }); },
    onPanResponderTerminate: () => setSlide({ x: 0, y: 0 }),
  }), [base.center.x, base.center.y, base.zoom, world]);
  const zoom = (by: number) => setView({ center: base.center, zoom: Math.min(18, Math.max(3, base.zoom + by)) });
  const isDark = theme.page === "#0a1521";
  return (
    <View onLayout={({ nativeEvent: { layout } }) => setSize({ width: layout.width, height: layout.height })} style={[{ backgroundColor: theme.blueSoft, overflow: "hidden", borderRadius: 22 }, style]}>
      <View {...(isStill ? {} : pan.panHandlers)} style={[{ position: "absolute", inset: 0 }, Platform.OS === "web" && !isStill && ({ touchAction: "none", cursor: "grab", userSelect: "none" } as object)]}>
        <View aria-hidden style={[{ position: "absolute", inset: 0 }, isDark && Platform.OS === "web" && ({ filter: "invert(1) hue-rotate(180deg) brightness(.85)" } as object)]}>{size.width > 0 && tilesFor(center, base.zoom, size.width, size.height).map(({ key, url, left, top }) => <Image key={key} source={{ uri: url, ...(Platform.OS !== "web" && { headers: { "User-Agent": "FieldFlow/2.0" } }) }} alt="" style={{ position: "absolute", left, top, width: 256.5, height: 256.5 }} />)}</View>
        {size.width > 0 && people.map(({ id, name, latitude, longitude }) => {
          if (latitude === null || longitude === null) return null;
          const { x, y } = spotOf(latitude, longitude);
          return <View key={id} role="img" aria-label={`${name} is here`} style={{ position: "absolute", left: (x - center.x) * world + size.width / 2 - 24, top: (y - center.y) * world + size.height / 2 - 24, borderWidth: 4, borderColor: "#ffc83d", borderRadius: 30, backgroundColor: "#ffc83d" }}><Face name={name} size={40} /></View>;
        })}
        {size.width > 0 && pins.toSorted((a, b) => Number(a.id === chosen) - Number(b.id === chosen) || b.latitude - a.latitude).map(({ id, latitude, longitude, label, type, isDone }) => {
          const { x, y } = spotOf(latitude, longitude);
          const isChosen = id === chosen;
          const Icon = typeIcons[type];
          const color = isChosen ? theme.navy : isDone ? "#5c7085" : { Water: "#0b63ce", Heating: "#c4440f", Electric: "#8a5e00", Other: "#6a52b8" }[type];
          const place = { position: "absolute", left: (x - center.x) * world + size.width / 2 - 21, top: (y - center.y) * world + size.height / 2 - 50, width: 42, height: 50, alignItems: "center", paddingTop: 10 } as const;
          const inside = <><View style={{ position: "absolute", inset: 0 }}><Svg width={42} height={50} viewBox="0 0 42 50"><Path d="M21 49 C9 34 2 29 2 19.5 A19 18.5 0 0 1 40 19.5 C40 29 33 34 21 49 Z" fill={color} stroke="#ffffff" strokeWidth={2.5} /></Svg></View><Icon size={19} color={isChosen ? theme.sun : "#ffffff"} strokeWidth={2.4} /></>;
          return onChoose ? <Tap key={id} role="button" aria-label={label} aria-pressed={isChosen} onPress={() => onChoose(id)} style={place}>{inside}</Tap> : <View key={id} role="img" aria-label={label} style={place}>{inside}</View>;
        })}
      </View>
      {!isStill && <View style={{ position: "absolute", top: 14, right: 14, gap: 8 }}>{([["Closer", 1, Plus], ["Farther", -1, Minus]] as const).map(([label, by, Icon]) => <Tap key={label} role="button" aria-label={label} onPress={() => zoom(by)} style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: "#ffffff", alignItems: "center", justifyContent: "center" }}><Icon size={22} color="#10243a" /></Tap>)}</View>}
      <View style={{ position: "absolute", right: 0, bottom: 0, backgroundColor: "#ffffff", paddingHorizontal: 8, paddingVertical: 2, borderTopLeftRadius: 8 }}><Txt kind="small" color="#24476e" style={{ fontSize: 12, lineHeight: 16, textDecorationLine: "underline" }} {...linkTo("https://www.openstreetmap.org/copyright")}>© OpenStreetMap contributors</Txt></View>
    </View>
  );
}

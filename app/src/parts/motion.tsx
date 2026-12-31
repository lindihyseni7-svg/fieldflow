import { useEffect, useState, type ReactNode } from "react";
import { AccessibilityInfo, Animated, Easing, Platform, View, type StyleProp, type ViewStyle } from "react-native";
import Svg, { Circle } from "react-native-svg";

// A browser moves these things without the native part.
const native = Platform.OS !== "web";
/** False until the phone says that movement is welcome. */
export function useMotion() {
  const [isWanted, setIsWanted] = useState(false);
  useEffect(() => {
    let isHere = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((isReduced) => { if (isHere) setIsWanted(!isReduced); });
    const watch = AccessibilityInfo.addEventListener("reduceMotionChanged", (isReduced) => setIsWanted(!isReduced));
    return () => { isHere = false; watch.remove(); };
  }, []);
  return isWanted;
}

const useValue = (start: number) => useState(() => new Animated.Value(start))[0];

/** Slides up into its place. It is never see-through, so it can be read from the start. */
export function Rise({ children, delay = 0, from = 22, style }: { children: ReactNode; delay?: number; from?: number; style?: StyleProp<ViewStyle> }) {
  const isWanted = useMotion();
  const value = useValue(0);
  useEffect(() => {
    if (!isWanted) return;
    value.setValue(from);
    const move = Animated.timing(value, { toValue: 0, duration: 520, delay, easing: Easing.out(Easing.cubic), useNativeDriver: native });
    move.start();
    return () => { move.stop(); value.setValue(0); };
  }, [delay, from, isWanted, value]);
  return <Animated.View style={[style, { transform: [{ translateY: value }] }]}>{children}</Animated.View>;
}

/** Jumps a little when `trigger` changes, for example when a point is ticked. */
export function Pop({ children, trigger }: { children: ReactNode; trigger: unknown }) {
  const isWanted = useMotion();
  const value = useValue(1);
  useEffect(() => {
    if (!isWanted) return;
    value.setValue(0.72);
    const move = Animated.spring(value, { toValue: 1, friction: 4, tension: 160, useNativeDriver: native });
    move.start();
    return () => { move.stop(); value.setValue(1); };
  }, [isWanted, trigger, value]);
  return <Animated.View style={{ transform: [{ scale: value }] }}>{children}</Animated.View>;
}

/** A dot that breathes: somebody works right now. */
export function Pulse({ color, size = 12 }: { color: string; size?: number }) {
  const isWanted = useMotion();
  const value = useValue(0);
  useEffect(() => {
    if (!isWanted) return;
    const move = Animated.loop(Animated.timing(value, { toValue: 1, duration: 1700, easing: Easing.out(Easing.quad), useNativeDriver: native }));
    move.start();
    return () => { move.stop(); value.setValue(0); };
  }, [isWanted, value]);
  const round = { width: size, height: size, borderRadius: size, backgroundColor: color } as const;
  return <View aria-hidden style={{ width: size, height: size }}><Animated.View style={[round, { position: "absolute", opacity: value.interpolate({ inputRange: [0, 1], outputRange: [0.55, 0] }), transform: [{ scale: value.interpolate({ inputRange: [0, 1], outputRange: [1, 2.6] }) }] }]} /><View style={round} /></View>;
}

const MovingCircle = Animated.createAnimatedComponent(Circle);
/** A ring that fills up. */
export function Ring({ part, size, width, color, back, children }: { part: number; size: number; width: number; color: string; back: string; children?: ReactNode }) {
  const isWanted = useMotion();
  const value = useValue(part);
  const radius = (size - width) / 2;
  const length = 2 * Math.PI * radius;
  useEffect(() => {
    if (!isWanted) { value.setValue(part); return; }
    const move = Animated.timing(value, { toValue: part, duration: 800, easing: Easing.out(Easing.cubic), useNativeDriver: false });
    move.start();
    return () => move.stop();
  }, [isWanted, part, value]);
  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <View aria-hidden style={{ position: "absolute", transform: [{ rotate: "-90deg" }] }}><Svg width={size} height={size}><Circle cx={size / 2} cy={size / 2} r={radius} stroke={back} strokeWidth={width} fill="none" /><MovingCircle cx={size / 2} cy={size / 2} r={radius} stroke={color} strokeWidth={part > 0 ? width : 0} strokeLinecap="round" fill="none" strokeDasharray={`${length}`} strokeDashoffset={value.interpolate({ inputRange: [0, 1], outputRange: [length, 0] })} /></Svg></View>
      {children}
    </View>
  );
}

const colors = ["#ffc83d", "#0b63ce", "#ff7a4d", "#2fb07a", "#8f78e0"];
const bits = Array.from({ length: 34 }, (_, index) => ({ key: index, x: Math.cos(index * 2.4) * (70 + (index * 37) % 190), y: 150 + (index * 53) % 260, up: 60 + (index * 29) % 130, turn: (index * 97) % 720 - 360, color: colors[index % colors.length]! }));
/** Paper flies for a moment when a job is done. */
export function Cheer() {
  const isWanted = useMotion();
  const value = useValue(0);
  useEffect(() => {
    if (!isWanted) return;
    const move = Animated.timing(value, { toValue: 1, duration: 1900, easing: Easing.out(Easing.quad), useNativeDriver: native });
    move.start();
    return () => move.stop();
  }, [isWanted, value]);
  if (!isWanted) return null;
  return <View aria-hidden pointerEvents="none" style={{ position: "absolute", top: 40, left: "50%", zIndex: 5 }}>{bits.map(({ key, x, y, up, turn, color }) => <Animated.View key={key} style={{ position: "absolute", width: key % 3 ? 9 : 14, height: key % 3 ? 14 : 8, borderRadius: 3, backgroundColor: color, opacity: value.interpolate({ inputRange: [0, 0.02, 0.7, 1], outputRange: [0, 1, 1, 0] }), transform: [{ translateX: value.interpolate({ inputRange: [0, 1], outputRange: [0, x] }) }, { translateY: value.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, -up, y] }) }, { rotate: value.interpolate({ inputRange: [0, 1], outputRange: ["0deg", `${turn}deg`] }) }] }} />)}</View>;
}

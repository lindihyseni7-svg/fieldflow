import * as Location from "expo-location";

/** Where the phone is, if the person allows it. Nobody waits longer than five seconds for it, and work goes on without it. */
export async function findPlace(): Promise<{ latitude: number; longitude: number } | undefined> {
  try {
    const { granted } = await Location.requestForegroundPermissionsAsync();
    if (!granted) return undefined;
    const found = await Promise.race([Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }), new Promise<null>((resolve) => setTimeout(() => resolve(null), 5_000))]);
    return found ? { latitude: found.coords.latitude, longitude: found.coords.longitude } : undefined;
  } catch { return undefined; }
}

/** Tells every new place, but at most three times in a minute. Returns how to stop it. */
export function followPlace(tell: (place: { latitude: number; longitude: number }) => void, refuse: () => void) {
  let isOver = false, last = 0;
  let watch: Location.LocationSubscription | null = null;
  void (async () => {
    try {
      if (!(await Location.requestForegroundPermissionsAsync()).granted) { refuse(); return; }
      const found = await Location.watchPositionAsync({ accuracy: Location.Accuracy.Balanced, timeInterval: 20_000, distanceInterval: 30 }, ({ coords: { latitude, longitude } }) => {
        if (isOver || Date.now() - last < 20_000) return;
        last = Date.now();
        tell({ latitude, longitude });
      });
      if (isOver) found.remove(); else watch = found;
    } catch { refuse(); }
  })();
  return () => { isOver = true; watch?.remove(); };
}

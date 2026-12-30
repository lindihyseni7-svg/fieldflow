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

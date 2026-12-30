import { Barlow_500Medium } from "@expo-google-fonts/barlow/500Medium";
import { Barlow_700Bold } from "@expo-google-fonts/barlow/700Bold";
import { BarlowCondensed_700Bold } from "@expo-google-fonts/barlow-condensed/700Bold";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { Platform } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StoreProvider } from "../store";
import { useTheme } from "../theme";

/** Only on the web. On a phone, the app is installed anyway. */
async function openWithoutConnection() {
  if (!("serviceWorker" in navigator)) return;
  try {
    await navigator.serviceWorker.register("/sw.js");
    const { active } = await navigator.serviceWorker.ready;
    active?.postMessage(performance.getEntriesByType("resource").map(({ name }) => name).filter((name) => name.startsWith(location.origin) && /\/(_expo|assets)\//.test(name)));
  } catch { /* The browser doesn't allow it, for example in a private window. */ }
}

export default function Layout() {
  const theme = useTheme();
  const [isReady, problem] = useFonts({ "Barlow-Medium": Barlow_500Medium, "Barlow-Bold": Barlow_700Bold, "BarlowCondensed-Bold": BarlowCondensed_700Bold });
  useEffect(() => { if ((isReady || problem) && Platform.OS === "web" && !__DEV__) void openWithoutConnection(); }, [isReady, problem]);
  if (!isReady && !problem) return null;
  return <SafeAreaProvider><StoreProvider><StatusBar style="dark" /><Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.page } }} /></StoreProvider></SafeAreaProvider>;
}

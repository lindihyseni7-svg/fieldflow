import { BricolageGrotesque_700Bold } from "@expo-google-fonts/bricolage-grotesque/700Bold";
import { Figtree_500Medium } from "@expo-google-fonts/figtree/500Medium";
import { Figtree_700Bold } from "@expo-google-fonts/figtree/700Bold";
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
  const [isReady, problem] = useFonts({ "Figtree-Medium": Figtree_500Medium, "Figtree-Bold": Figtree_700Bold, "Bricolage-Bold": BricolageGrotesque_700Bold });
  useEffect(() => { if ((isReady || problem) && Platform.OS === "web" && !__DEV__) void openWithoutConnection(); }, [isReady, problem]);
  if (!isReady && !problem) return null;
  return <SafeAreaProvider><StoreProvider><StatusBar style="auto" /><Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.page } }} /></StoreProvider></SafeAreaProvider>;
}

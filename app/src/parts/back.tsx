import { useRouter } from "expo-router";
import ArrowLeft from "lucide-react-native/icons/arrow-left";
import { Pressable } from "react-native";
import { useTheme } from "../theme";
import { Txt } from "./ui";

export function Back() {
  const theme = useTheme();
  const router = useRouter();
  return <Pressable role="link" onPress={() => router.canGoBack() ? router.back() : router.replace("/")} style={{ flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44, alignSelf: "flex-start", paddingRight: 16 }}><ArrowLeft color={theme.black} size={24} /><Txt kind="strong" color={theme.black}>Back</Txt></Pressable>;
}

import * as Linking from "expo-linking";
import { Platform } from "react-native";

/** A real link on the web, so people can copy it or open it in a new tab. On a phone, the system opens it. */
export const linkTo = (address: string): object => Platform.OS === "web"
  ? { role: "link", href: address, hrefAttrs: address.startsWith("tel:") ? {} : { target: "_blank", rel: "noopener" } }
  : { role: "link", onPress: () => void Linking.openURL(address).catch(() => undefined) };

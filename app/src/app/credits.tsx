import { Image, View } from "react-native";
import { credits, photos } from "../parts/photo";
import { Shell } from "../parts/shell";
import { Txt } from "../parts/ui";
import { linkTo } from "../platform/link";
import { useTheme } from "../theme";

export default function Credits() {
  const theme = useTheme();
  return (
    <Shell isBack width={760} title="Photos and maps">
      <Txt>These people let others use their photos under the licence <Txt color={theme.accent} style={{ textDecorationLine: "underline" }} {...linkTo("https://creativecommons.org/licenses/by/2.0/")}>CC BY 2.0</Txt>. The photos are cut and made smaller. The people in them have nothing to do with FieldFlow.</Txt>
      {credits.map(({ photo, title, author, url }) => <View key={photo} style={{ flexDirection: "row", gap: 16, alignItems: "center" }}><Image source={photos[photo]} alt="" style={{ width: 110, height: 82, borderRadius: 16 }} /><View style={{ flex: 1 }}><Txt kind="strong" color={theme.accent} style={{ textDecorationLine: "underline" }} {...linkTo(url)}>{title}</Txt><Txt kind="small" color={theme.quiet}>{author}</Txt></View></View>)}
      <Txt>In the demo there are three more: “Bunker R12 Den Helder” from above, <Txt color={theme.accent} style={{ textDecorationLine: "underline" }} {...linkTo("https://www.flickr.com/photos/hanataro/689823158/")}>03 Apt 13</Txt> by Lonnie, and <Txt color={theme.accent} style={{ textDecorationLine: "underline" }} {...linkTo("https://www.flickr.com/photos/homesower/8394124620")}>Accessible kitchen sink</Txt> by Joffre Essley.</Txt>
      <Txt>The maps and the search for addresses come from <Txt color={theme.accent} style={{ textDecorationLine: "underline" }} {...linkTo("https://www.openstreetmap.org/copyright")}>OpenStreetMap</Txt> and the people who draw it.</Txt>
    </Shell>
  );
}

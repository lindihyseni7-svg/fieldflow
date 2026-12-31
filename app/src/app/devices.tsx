import { Redirect, useRouter } from "expo-router";
import Plus from "lucide-react-native/icons/plus";
import { useState } from "react";
import { View } from "react-native";
import { addDays, dayOf, longDay } from "../core/days";
import { nextService } from "../core/insight";
import { Rise } from "../parts/motion";
import { Shell } from "../parts/shell";
import { Badge, Button, Field, styles, Tap, Txt, TypeIcon } from "../parts/ui";
import { useStore } from "../store";
import { useTheme } from "../theme";

export default function Devices() {
  const theme = useTheme();
  const router = useRouter();
  const { me, assets, jobs } = useStore();
  const [text, setText] = useState("");
  if (me === undefined) return null;
  if (me === null) return <Redirect href="/" />;
  const today = dayOf(new Date());
  const all = assets.map((asset) => ({ asset, next: nextService(asset, jobs) })).filter(({ asset }) => `${asset.name} ${asset.customer} ${asset.address} ${asset.serial ?? ""}`.toLowerCase().includes(text.trim().toLowerCase())).sort((a, b) => (a.next ?? "9").localeCompare(b.next ?? "9"));
  return (
    <Shell title="Devices" lead="What your team looks after: with its history, its warranty and a code to stick on it." actions={me.role === "Manager" && <Button small label="New device" icon={(color) => <Plus color={color} size={19} />} onPress={() => router.push("/device/edit")} />}>
      {assets.length > 3 && <Field label="Search devices" isHidden placeholder="Name, customer or number" value={text} onChangeText={setText} maxLength={80} />}
      <View style={[styles.row, { gap: 14, alignItems: "stretch" }]}>{all.map(({ asset, next }, index) => {
        const isPlanned = jobs.some((job) => job.assetId === asset.id && (job.status === "Open" || job.status === "Started"));
        return <Rise key={asset.id} delay={Math.min(index, 8) * 50} style={{ flexGrow: 1, flexBasis: 320 }}><Tap lift role="link" onPress={() => router.push({ pathname: "/device/[id]", params: { id: asset.id } })} style={{ backgroundColor: theme.paper, borderRadius: 22, padding: 18, gap: 10, flexGrow: 1 }}>
          <View style={{ flexDirection: "row", gap: 13, alignItems: "center" }}><TypeIcon type={asset.type} /><View style={{ flex: 1 }}><Txt kind="strong">{asset.name}</Txt><Txt kind="small" color={theme.quiet}>{asset.customer}</Txt></View></View>
          <View style={styles.row}>{isPlanned ? <Badge label="A job is planned" tone="blue" /> : next && next < today ? <Badge label={`Service was due on ${longDay(next)}`} tone="bad" /> : next && next < addDays(today, 60) ? <Badge label={`Service on ${longDay(next)}`} tone="sun" /> : next ? <Badge label={`Next service ${longDay(next)} ${next.slice(0, 4)}`} /> : null}{asset.warrantyUntil && asset.warrantyUntil >= today && <Badge label="Under warranty" tone="good" />}</View>
        </Tap></Rise>;
      })}</View>
      {all.length === 0 && <Txt>{assets.length ? "No device has these words." : "No devices yet. Add a boiler or a fuse box, and the app remembers its services."}</Txt>}
    </Shell>
  );
}

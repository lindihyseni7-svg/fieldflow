import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { Platform, View } from "react-native";
import { home } from "../../api";
import { dayOf, longDay } from "../../core/days";
import { nextService } from "../../core/insight";
import { JobCard } from "../../parts/job-card";
import { Qr } from "../../parts/qr";
import { Shell } from "../../parts/shell";
import { Badge, Button, Card, styles, Txt, TypeIcon, useIsWide } from "../../parts/ui";
import { useStore } from "../../store";
import { useTheme } from "../../theme";

export default function Device() {
  const theme = useTheme();
  const router = useRouter();
  const isWide = useIsWide();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { me, assets, jobs, members } = useStore();
  if (me === undefined) return null;
  if (me === null) return <Redirect href="/sign-in" />;
  const asset = assets.find((one) => one.id === id);
  if (!asset) return <Shell isBack title="This device is not in your list"><Txt>{me.role === "Worker" ? "You see a device when you have a job for it." : "Perhaps somebody has deleted it."}</Txt></Shell>;
  const today = dayOf(new Date());
  const year = (day: string) => `${longDay(day)} ${day.slice(0, 4)}`;
  const next = nextService(asset, jobs);
  const history = jobs.filter(({ assetId }) => assetId === id).toReversed();
  const facts = [["Customer", asset.customer], ["Address", asset.address], ["Number", asset.serial], ["Built in", asset.installedOn && year(asset.installedOn)], ["Warranty", asset.warrantyUntil && `${asset.warrantyUntil >= today ? "until" : "ended on"} ${year(asset.warrantyUntil)}`], ["Service", asset.everyMonths && `every ${asset.everyMonths} months`], ["Next service", next && year(next)]] as const;
  return (
    <Shell isBack title={asset.name} actions={me.role === "Manager" && <><Button small label="Plan a service" onPress={() => router.push({ pathname: "/job/edit", params: { device: asset.id } })} /><Button small tone="soft" label="Change" onPress={() => router.push({ pathname: "/device/edit", params: { id: asset.id } })} /></>}>
      <View style={{ flexDirection: isWide ? "row" : "column", gap: 20, alignItems: isWide ? "flex-start" : "stretch" }}>
        <Card style={{ flex: isWide ? 1.5 : undefined }}>
          <View style={styles.row}><TypeIcon type={asset.type} size={56} />{next && next < today && <Badge label="The service is due" tone="bad" />}{asset.warrantyUntil && asset.warrantyUntil >= today && <Badge label="Under warranty" tone="good" />}</View>
          {facts.map(([name, value]) => value ? <View key={name} style={{ flexDirection: "row", gap: 14 }}><Txt color={theme.quiet} style={{ width: 112 }}>{name}</Txt><Txt kind="strong" style={{ flex: 1 }}>{value}</Txt></View> : null)}
          {asset.notes && <Txt>{asset.notes}</Txt>}
        </Card>
        <Card title="Code for the device" style={{ flex: isWide ? 1 : undefined, alignItems: "center" }}><Qr text={`${Platform.OS === "web" ? location.origin : home}/device/${asset.id}`} label={`QR code that opens the page of ${asset.name}`} /><Txt kind="small" color={theme.quiet} style={{ textAlign: "center" }}>Print it and stick it on the device. A worker scans it with the camera and sees this page. Strangers see only the sign-in.</Txt></Card>
      </View>
      <View style={{ gap: 10 }}><Txt kind="head" level={2}>History</Txt>{history.length === 0 && <Txt>No jobs with this device yet.</Txt>}{history.map((job) => <JobCard hasDay key={job.id} job={job} who={members.find((one) => one.id === job.memberId)?.name ?? null} />)}</View>
    </Shell>
  );
}

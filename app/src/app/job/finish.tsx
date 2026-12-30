import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { Back } from "../../parts/back";
import { SyncBar } from "../../parts/frame";
import { SignatureField } from "../../parts/signature";
import { Button, Field, Page, Txt, Wrong } from "../../parts/ui";
import { findPlace } from "../../platform/place";
import { useStore } from "../../store";
import { useTheme } from "../../theme";

export default function Finish() {
  const theme = useTheme();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { me, jobs, act } = useStore();
  const job = jobs.find((one) => one.id === id);
  const [text, setText] = useState("");
  const [signedBy, setSignedBy] = useState("");
  const [signature, setSignature] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  if (me === undefined || isBusy && job?.status === "Done") return null;
  if (!me || !job || job.status !== "Started") return <Redirect href="/" />;
  const open = job.checklist.filter(({ done }) => !done);
  const send = async () => {
    if (!text.trim()) { setProblem("Write what was done. The customer reads it in the report."); return; }
    setIsBusy(true);
    act({ jobId: job.id, kind: "Finish", text: text.trim(), signedBy: signedBy.trim(), signature, ...await findPlace() });
    if (router.canGoBack()) router.back(); else router.replace("/");
  };
  return (
    <Page title="Finish the job" bar={<SyncBar />} head={<><Back /><Txt kind="title" level={1} color={theme.black}>Finish the job</Txt><Txt color={theme.black}>{job.title}, {job.customer}</Txt></>}>
      {open.length > 0 && <View style={{ borderLeftWidth: 6, borderColor: theme.orange, paddingLeft: 12 }}><Txt kind="strong">Not checked yet: {open.map((item) => item.text).join(", ")}</Txt></View>}
      <Field label="What was done?" value={text} onChangeText={setText} multiline maxLength={2000} />
      <View style={{ gap: 6 }}><Txt kind="strong">Signature of the customer</Txt><SignatureField value={signature} onChange={setSignature} />{signature !== "" && <Button small tone="line" label="Sign again" onPress={() => setSignature("")} style={{ alignSelf: "flex-start" }} />}</View>
      <Field label="Name of the person who signs" value={signedBy} onChangeText={setSignedBy} maxLength={80} />
      <Wrong>{problem}</Wrong>
      <Button label="Finish the job" isBusy={isBusy} onPress={() => void send()} />
    </Page>
  );
}

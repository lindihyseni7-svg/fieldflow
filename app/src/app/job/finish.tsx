import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import CircleAlert from "lucide-react-native/icons/circle-alert";
import { useState } from "react";
import { View } from "react-native";
import { costOf, money } from "../../core/insight";
import { Shell } from "../../parts/shell";
import { SignatureField } from "../../parts/signature";
import { Button, Card, Field, Txt, Wrong } from "../../parts/ui";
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
    router.dismissTo({ pathname: "/job/[id]", params: { id: job.id, isNew: "1" } });
  };
  return (
    <Shell isBack width={680} title="Finish the job" lead={`${job.title}, ${job.customer}`}>
      {open.length > 0 && <View style={{ backgroundColor: theme.sunSoft, borderRadius: 18, padding: 16, flexDirection: "row", gap: 12 }}><CircleAlert color={theme.ink} size={22} /><Txt style={{ flex: 1 }}><Txt kind="strong">Not checked yet: </Txt>{open.map((item) => item.text).join(", ")}</Txt></View>}
      <Card title="1. The work"><Field label="What was done?" value={text} onChangeText={setText} multiline maxLength={2000} />{job.materials.length > 0 && <Txt kind="small" color={theme.quiet}>{job.materials.length} {job.materials.length === 1 ? "material" : "materials"} for {money(costOf(job))} will be in the report.</Txt>}</Card>
      <Card title="2. The signature">
        <Txt kind="small" color={theme.quiet}>Give the phone to the customer. They sign with a finger.</Txt>
        <SignatureField value={signature} onChange={setSignature} />
        {signature !== "" && <Button small tone="soft" label="Sign again" onPress={() => setSignature("")} style={{ alignSelf: "flex-start" }} />}
        <Field label="Name of the person who signs" value={signedBy} onChangeText={setSignedBy} maxLength={80} />
      </Card>
      <Wrong>{problem}</Wrong>
      <Button label="Finish the job" isBusy={isBusy} onPress={() => void send()} />
    </Shell>
  );
}

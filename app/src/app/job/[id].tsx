import { Redirect, useLocalSearchParams } from "expo-router";
import { Back } from "../../parts/back";
import { SyncBar } from "../../parts/frame";
import { JobHead, JobView } from "../../parts/job-view";
import { Page, Txt } from "../../parts/ui";
import { useStore } from "../../store";
import { useTheme } from "../../theme";

export default function JobPage() {
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { me, jobs } = useStore();
  const job = jobs.find((one) => one.id === id);
  if (me === undefined) return null;
  if (me === null) return <Redirect href="/" />;
  if (!job) return <Page title="Job" head={<><Back /><Txt kind="title" level={1} color={theme.black}>This job is not on your list</Txt></>} bar={<SyncBar />}><Txt>The office can have given it to somebody else.</Txt></Page>;
  return <Page title={job.title} head={<><Back /><JobHead job={job} /></>} bar={<SyncBar />}><JobView job={job} /></Page>;
}

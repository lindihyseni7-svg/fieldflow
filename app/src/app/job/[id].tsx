import { Redirect, useLocalSearchParams } from "expo-router";
import { HeadLine, JobView, NextStep } from "../../parts/job-view";
import { Cheer } from "../../parts/motion";
import { Shell } from "../../parts/shell";
import { Txt } from "../../parts/ui";
import { useStore } from "../../store";

export default function JobPage() {
  const { id, isNew } = useLocalSearchParams<{ id: string; isNew?: string }>();
  const { me, jobs } = useStore();
  const job = jobs.find((one) => one.id === id);
  if (me === undefined) return null;
  if (me === null) return <Redirect href="/" />;
  if (!job) return <Shell isBack title="This job is not on your list"><Txt>The office can have given it to somebody else.</Txt></Shell>;
  const hasStep = job.memberId === me.id && (job.status === "Open" || job.status === "Started");
  return <Shell isBack title={job.title} lead={<HeadLine job={job} />} footer={hasStep ? <NextStep job={job} /> : undefined}>{isNew && job.status === "Done" && <Cheer />}<JobView job={job} /></Shell>;
}

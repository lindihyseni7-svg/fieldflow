import { Redirect, useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { dayOf } from "../core/days";
import { isOver } from "../core/insight";
import { JobCard } from "../parts/job-card";
import { MapView } from "../parts/map";
import { Shell } from "../parts/shell";
import { Choice, styles, Txt } from "../parts/ui";
import { useStore } from "../store";

/** For a worker: the own jobs. The office has its map in "Dispatch". */
export default function MapPage() {
  const router = useRouter();
  const { me, jobs } = useStore();
  const [isAll, setIsAll] = useState(false);
  const [chosen, setChosen] = useState<string | null>(null);
  if (me === undefined) return null;
  if (me === null) return <Redirect href="/" />;
  if (me.role === "Manager") return <Redirect href="/plan?view=map" />;
  const today = dayOf(new Date());
  const shown = jobs.filter((job) => !isOver(job) && (isAll || job.plannedFor <= today));
  const placed = shown.filter(({ latitude }) => latitude !== null);
  const job = shown.find(({ id }) => id === chosen);
  return (
    <Shell title="Map">
      <View role="radiogroup" aria-label="Which jobs" style={styles.row}><Choice label="Today" isChosen={!isAll} onPress={() => setIsAll(false)} /><Choice label="All open jobs" isChosen={isAll} onPress={() => setIsAll(true)} /></View>
      <MapView style={{ height: 420 }} chosen={chosen} onChoose={(id) => id === chosen ? router.push({ pathname: "/job/[id]", params: { id } }) : setChosen(id)} pins={placed.map(({ id, title, type, latitude, longitude }) => ({ id, label: title, type, latitude: latitude!, longitude: longitude! }))} />
      {job ? <JobCard job={job} /> : <Txt>{placed.length === 0 ? "None of these jobs has a place on the map." : "Press a pin to see the job."}</Txt>}
    </Shell>
  );
}

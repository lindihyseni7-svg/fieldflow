import { TodayOffice } from "../parts/today-office";
import { TodayWorker } from "../parts/today-worker";
import { Welcome } from "../parts/welcome";
import { useStore } from "../store";

export default function Home() {
  const { me } = useStore();
  return me === undefined ? null : me === null ? <Welcome /> : me.role === "Manager" ? <TodayOffice /> : <TodayWorker />;
}

import AsyncStorage from "@react-native-async-storage/async-storage";
import { randomUUID } from "expo-crypto";
import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AppState, Platform } from "react-native";
import { call, home, Problem } from "./api";
import { empty, merge, readMemory, visibleJobs } from "./core/memory";
import { newsOf, type News } from "./core/news";
import type { Action, Asset, Job, Me, Member, Memory, Refused, SyncAnswer } from "./core/types";
import { dropPhoto, keepPhoto, sendPhoto } from "./platform/photos";
import { followPlace } from "./platform/place";
import { readToken, writeToken } from "./platform/token";

type SignedIn = { token: string; me: Me };
type Store = {
  /** Undefined while the phone looks if somebody is signed in. */
  me: Me | null | undefined; jobs: Job[]; members: Member[]; assets: Asset[]; waiting: Action[]; refused: Refused[]; isOffline: boolean;
  signIn: (path: string, body?: unknown) => Promise<void>; signOut: () => Promise<void>; act: (action: Omit<Action, "id" | "at">) => void; addPhoto: (jobId: string, uri: string) => Promise<void>;
  /** For the office: asks the server now, and then gets the new jobs. */
  ask: <T>(method: string, path: string, body?: unknown) => Promise<T>; sync: () => Promise<void>; forgetRefused: () => void;
  /** Something that has just come in, for a moment. */
  fresh: News | null; hideFresh: () => void; seenUntil: string; markSeen: () => void;
  /** Does the office see on the map where this person drives? Only until they arrive. */
  isSharing: boolean; share: (isOn: boolean) => void;
};

const Context = createContext<Store | null>(null);
export const useStore = () => use(Context)!;
const memoryKey = (me: Me) => `memory.${me.id}`;

export function StoreProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  const [memory, setMemory] = useState<Memory>(empty);
  const [isOffline, setIsOffline] = useState(false);
  const [fresh, setFresh] = useState<News | null>(null);
  const [seenUntil, setSeenUntil] = useState("");
  const [wantsSharing, setWantsSharing] = useState(false);
  // The same values for work that goes on between two pictures of the screen.
  const now = useRef<{ me: Me | null; token: string | null; memory: Memory; running: Promise<void> | null; again: boolean }>({ me: null, token: null, memory: empty, running: null, again: false });
  const writes = useRef(Promise.resolve());

  /** Every change is written down before anything else can go wrong. */
  const remember = useCallback((next: Memory) => {
    now.current.memory = next;
    setMemory(next);
    const owner = now.current.me;
    if (owner) writes.current = writes.current.then(() => AsyncStorage.setItem(memoryKey(owner), JSON.stringify(next))).catch(() => undefined);
  }, []);

  const enter = useCallback(async ({ token, me: person }: SignedIn) => {
    const [text, seen] = await Promise.all([AsyncStorage.getItem(memoryKey(person)), AsyncStorage.getItem(`seen.${person.id}`)]);
    setSeenUntil(seen ?? new Date(Date.now() - 3_600_000).toISOString());
    setFresh(null);
    now.current = { ...now.current, me: person, token };
    now.current.memory = readMemory(text);
    setMemory(now.current.memory);
    setMe(person);
  }, []);

  /** Work that waits stays on the phone, and goes on when the same person signs in again. */
  const leave = useCallback(async () => {
    const { me: person, memory: last } = now.current;
    now.current = { ...now.current, me: null, token: null, memory: empty };
    setMe(null);
    setMemory(empty);
    setWantsSharing(false);
    await writes.current;
    await writeToken(null);
    await AsyncStorage.removeItem("me");
    if (person && last.waiting.length === 0) await AsyncStorage.removeItem(memoryKey(person));
  }, []);

  const syncOnce = useCallback(async () => {
    const { token, me: person } = now.current;
    if (!token || !person) return;
    const isSame = () => now.current.token === token;
    try {
      const batch = now.current.memory.waiting.slice(0, 50);
      const lost = new Set<string>();
      // First the photos themselves, then the actions that say where they belong.
      for (const { id, kind, photoId } of batch) {
        if (kind !== "Photo" || !photoId) continue;
        let answer: Response | null;
        try { answer = await sendPhoto(photoId, `${home}/api/photos/${photoId}`, token); } catch { throw new Problem(0, ""); }
        if (answer?.status === 401) throw new Problem(401, "");
        if (answer && answer.status >= 500) throw new Problem(answer.status, "");
        if (!answer?.ok) lost.add(id);
      }
      const answer = await call<SyncAnswer>(token, "POST", "/sync", { since: now.current.memory.version, actions: batch });
      if (!isSame()) return;
      const old = now.current.memory;
      remember(merge(old, batch, answer));
      if (old.version > 0) {
        const known = new Set(newsOf(Object.values(old.jobs), person).map(({ event }) => event.id));
        const first = newsOf(answer.jobs, person).find(({ event }) => !known.has(event.id));
        if (first) setFresh(first);
      }
      for (const { id, kind, photoId } of batch) if (kind === "Photo" && photoId && !lost.has(id)) await dropPhoto(photoId).catch(() => undefined);
      setIsOffline(false);
      if (now.current.memory.waiting.length > 0) now.current.again = true;
    } catch (problem) {
      if (!isSame()) return;
      if (problem instanceof Problem && problem.status === 401) await leave();
      else setIsOffline(true);
    }
  }, [leave, remember]);

  /** Never two at the same time. Who asks during one gets another one afterwards. */
  const sync = useCallback((): Promise<void> => {
    if (now.current.running) { now.current.again = true; return now.current.running; }
    const run = (async () => { do { now.current.again = false; await syncOnce(); } while (now.current.again); })().finally(() => { now.current.running = null; });
    now.current.running = run;
    return run;
  }, [syncOnce]);

  useEffect(() => {
    void (async () => {
      const [token, text] = await Promise.all([readToken(), AsyncStorage.getItem("me")]).catch(() => [null, null]);
      if (token && text) { await enter({ token, me: JSON.parse(text) as Me }); void sync(); } else setMe(null);
    })();
  }, [enter, sync]);

  const isIn = me != null;
  useEffect(() => {
    if (!isIn) return;
    let isHere = true;
    // The server answers when something happens, so changes are here at once.
    const listen = async () => {
      while (isHere) {
        const { token, memory: { version } } = now.current;
        let pause = 300;
        if (AppState.currentState === "background" || !token) pause = 3000;
        else try { if ((await call<{ isNew: boolean }>(token, "GET", `/wait?since=${version}`, undefined, 40_000)).isNew && isHere) await sync(); } catch { pause = 5000; }
        await new Promise((resolve) => setTimeout(resolve, pause));
      }
    };
    void listen();
    // If that does not work, for example behind an old proxy.
    const timer = setInterval(() => { if (AppState.currentState !== "background") void sync(); }, 20_000);
    const state = AppState.addEventListener("change", (next) => { if (next === "active") void sync(); });
    const online = () => void sync();
    if (Platform.OS === "web") window.addEventListener("online", online);
    return () => { isHere = false; clearInterval(timer); state.remove(); if (Platform.OS === "web") window.removeEventListener("online", online); };
  }, [isIn, sync]);

  const isOnWay = isIn && Object.values(memory.jobs).some((job) => job.memberId === me.id && job.status === "Open" && job.leftAt && !job.arrivedAt) && !memory.waiting.some(({ kind }) => kind === "Arrive" || kind === "Start" || kind === "Finish");
  const isSharing = wantsSharing && isOnWay;
  useEffect(() => {
    if (!isSharing) return;
    const { token } = now.current;
    const stop = followPlace((place) => { void call(token, "PUT", "/place", place).catch(() => undefined); }, () => setWantsSharing(false));
    return () => { stop(); void call(token, "DELETE", "/place").catch(() => undefined); };
  }, [isSharing]);

  const doing = useMemo<Pick<Store, "hideFresh" | "markSeen" | "share" | "signIn" | "signOut" | "act" | "addPhoto" | "ask" | "sync" | "forgetRefused">>(() => ({
    // Nobody waits for the jobs here. Whoever calls this opens the first page afterwards, and by then somebody can already be further.
    signIn: async (path, body) => { const answer = await call<SignedIn>(now.current.token, "POST", `/account/${path}`, body); await writeToken(answer.token); await AsyncStorage.setItem("me", JSON.stringify(answer.me)); await enter(answer); void sync(); },
    signOut: async () => { await sync(); await call(now.current.token, "POST", "/account/logout").catch(() => undefined); await leave(); },
    act: (action) => { remember({ ...now.current.memory, waiting: [...now.current.memory.waiting, { ...action, id: randomUUID(), at: new Date().toISOString() }] }); void sync(); },
    addPhoto: async (jobId, uri) => { const photoId = randomUUID(); await keepPhoto(photoId, uri); remember({ ...now.current.memory, waiting: [...now.current.memory.waiting, { id: randomUUID(), at: new Date().toISOString(), jobId, kind: "Photo", photoId }] }); void sync(); },
    ask: async <T,>(method: string, path: string, body?: unknown) => { const answer = await call<T>(now.current.token, method, path, body); await sync(); return answer; },
    hideFresh: () => setFresh(null), share: setWantsSharing,
    markSeen: () => { const at = new Date().toISOString(); setSeenUntil(at); if (now.current.me) void AsyncStorage.setItem(`seen.${now.current.me.id}`, at).catch(() => undefined); },
    sync, forgetRefused: () => remember({ ...now.current.memory, refused: [] }),
  }), [enter, leave, remember, sync]);
  const store = useMemo<Store>(() => ({ ...doing, me, members: memory.members, assets: memory.assets, fresh, seenUntil, isSharing, jobs: visibleJobs(memory, me?.name ?? ""), waiting: memory.waiting, refused: memory.refused, isOffline }), [doing, me, memory, isOffline, fresh, seenUntil, isSharing]);

  return <Context value={store}>{children}</Context>;
}

import { useCallback, useState } from "react";
import { Problem } from "../api";

/** Runs something that can fail. It says what runs now, and what went wrong. */
export function useRun() {
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const run = useCallback(async (name: string, work: () => Promise<unknown>) => {
    setBusy(name);
    setProblem(null);
    try { await work(); return true; } catch (wrong) { setProblem(wrong instanceof Problem ? wrong.message : "That did not work. Try it again."); return false; } finally { setBusy(null); }
  }, []);
  return { busy, problem, setProblem, run };
}

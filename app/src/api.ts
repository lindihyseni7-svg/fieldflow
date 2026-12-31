import { Platform } from "react-native";

/** On the web, the server sends the app itself, so they have the same address. */
export const home = process.env.EXPO_PUBLIC_API_URL ?? (Platform.OS === "web" ? "" : "http://localhost:5070");

export class Problem extends Error {
  /** 0 means that the server was not reached. */
  constructor(readonly status: number, message: string) { super(message); }
}

export async function call<T>(token: string | null, method: string, path: string, body?: unknown, limit = 20_000): Promise<T> {
  // Without a limit, a weak signal could keep the app waiting for ever.
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), limit);
  let answer: Response;
  let text: string;
  try {
    answer = await fetch(`${home}/api${path}`, { method, signal: stop.signal, headers: { ...(body !== undefined && { "Content-Type": "application/json" }), ...(token && { Authorization: `Bearer ${token}` }) }, body: body === undefined ? undefined : JSON.stringify(body) });
    text = await answer.text();
  } catch { throw new Problem(0, "No connection. Try it again when you have a signal."); } finally { clearTimeout(timer); }
  let json: unknown;
  try { json = text ? JSON.parse(text) : undefined; } catch { throw new Problem(answer.ok ? 0 : answer.status, "The server didn’t answer as expected."); }
  if (!answer.ok) throw new Problem(answer.status, (json as { detail?: string } | undefined)?.detail ?? "That did not work. Try it again.");
  return json as T;
}

import { Directory, File, Paths } from "expo-file-system";
import { fetch } from "expo/fetch";

/** Photos that wait for a connection, as files of the app. The system may empty its cache at any time, so they don't stay there. */
const folder = () => { const found = new Directory(Paths.document, "waiting-photos"); if (!found.exists) found.create(); return found; };
const fileOf = (id: string) => new File(folder(), `${id}.jpg`);

export async function keepPhoto(id: string, uri: string) { await new File(uri).copy(fileOf(id)); }
export async function photoAddress(id: string): Promise<string | null> { const file = fileOf(id); return file.exists ? file.uri : null; }
export async function dropPhoto(id: string) { const file = fileOf(id); if (file.exists) file.delete(); }
export async function sendPhoto(id: string, url: string, token: string): Promise<Response | null> {
  const file = fileOf(id);
  return file.exists ? await fetch(url, { method: "PUT", body: file, headers: { Authorization: `Bearer ${token}`, "Content-Type": "image/jpeg" } }) as unknown as Response : null;
}

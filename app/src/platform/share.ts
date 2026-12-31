import { Share } from "react-native";

/** The phone asks where the text should go: a message, an email, or another app. */
export async function shareText(text: string): Promise<string | null> { await Share.share({ message: text }); return null; }
export async function saveFile(_name: string, content: string) { await Share.share({ message: content }); }

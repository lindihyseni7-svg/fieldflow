import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { Problem } from "../api";
import { Shell } from "../parts/shell";
import { Button, Card, Field, Txt, Wrong } from "../parts/ui";
import { useStore } from "../store";
import { useTheme } from "../theme";

const modes = { login: ["Sign in", "Sign in"], team: ["Create a team", "Create the team"], join: ["Join your team", "Join the team"] } as const;

export default function SignIn() {
  const theme = useTheme();
  const router = useRouter();
  const { signIn } = useStore();
  const { mode: asked, code: given } = useLocalSearchParams<{ mode?: string; code?: string }>();
  const mode = asked === "team" || asked === "join" ? asked : "login";
  const [form, setForm] = useState({ team: "", code: given ?? "", name: "", email: "", password: "" });
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const field = (key: keyof typeof form) => ({ value: form[key], onChangeText: (text: string) => setForm((old) => ({ ...old, [key]: text })) });
  const send = async () => {
    setIsBusy(true);
    setProblem(null);
    const { team, code, name, email, password } = form;
    try { await signIn(mode, mode === "login" ? { email, password } : mode === "team" ? { team, name, email, password } : { code, name, email, password }); router.dismissTo("/"); }
    catch (wrong) { setProblem(wrong instanceof Problem ? wrong.message : "That did not work."); setIsBusy(false); }
  };
  return (
    <Shell isBack width={560} title={modes[mode][0]} lead={mode === "team" ? "For the office. You plan the jobs, and your workers join with a code." : mode === "join" ? "For workers. Your office gives you the code." : undefined}><Card>
      {mode === "team" && <Field label="Name of the company or team" {...field("team")} maxLength={80} autoComplete="organization" />}
      {mode === "join" && <Field label="Code from your office" {...field("code")} maxLength={12} autoCapitalize="characters" autoComplete="off" />}
      {mode !== "login" && <Field label="Your name" {...field("name")} maxLength={80} autoComplete="name" />}
      <Field label="Email" {...field("email")} maxLength={254} autoComplete="email" keyboardType="email-address" autoCapitalize="none" />
      <Field label="Password" {...field("password")} maxLength={100} secureTextEntry autoComplete={mode === "login" ? "current-password" : "new-password"} autoCapitalize="none" hint={mode === "login" ? undefined : "At least 8 letters or signs."} onSubmitEditing={() => void send()} />
      <Wrong>{problem}</Wrong>
      <Button label={modes[mode][1]} isBusy={isBusy} onPress={() => void send()} />
      </Card>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 18 }}>{(["login", "team", "join"] as const).filter((one) => one !== mode).map((one) => <Pressable key={one} role="link" onPress={() => { setProblem(null); router.setParams({ mode: one }); }} style={{ minHeight: 44, justifyContent: "center" }}><Txt kind="strong" color={theme.accent}>{one === "login" ? "I have an account" : modes[one][0]}</Txt></Pressable>)}</View>
    </Shell>
  );
}

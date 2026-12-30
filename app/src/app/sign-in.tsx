import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Problem } from "../api";
import { Back } from "../parts/back";
import { Button, Field, Page, Txt, Wrong } from "../parts/ui";
import { useStore } from "../store";
import { useTheme } from "../theme";

const modes = { login: ["Sign in", "Sign in"], team: ["Create a team", "Create the team"], join: ["Join your team", "Join the team"] } as const;

export default function SignIn() {
  const theme = useTheme();
  const router = useRouter();
  const { signIn } = useStore();
  const { mode: asked } = useLocalSearchParams<{ mode?: string }>();
  const mode = asked === "team" || asked === "join" ? asked : "login";
  const [form, setForm] = useState({ team: "", code: "", name: "", email: "", password: "" });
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
    <Page title={modes[mode][0]} head={<><Back /><Txt kind="title" level={1} color={theme.black}>{modes[mode][0]}</Txt></>}>
      {mode === "team" && <Field label="Name of the company or team" {...field("team")} maxLength={80} autoComplete="organization" />}
      {mode === "join" && <Field label="Code from your office" {...field("code")} maxLength={12} autoCapitalize="characters" autoComplete="off" />}
      {mode !== "login" && <Field label="Your name" {...field("name")} maxLength={80} autoComplete="name" />}
      <Field label="Email" {...field("email")} maxLength={254} autoComplete="email" keyboardType="email-address" autoCapitalize="none" />
      <Field label="Password" {...field("password")} maxLength={100} secureTextEntry autoComplete={mode === "login" ? "current-password" : "new-password"} autoCapitalize="none" hint={mode === "login" ? undefined : "At least 8 letters or signs."} onSubmitEditing={() => void send()} />
      <Wrong>{problem}</Wrong>
      <Button label={modes[mode][1]} isBusy={isBusy} onPress={() => void send()} />
    </Page>
  );
}

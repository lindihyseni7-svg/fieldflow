import { Back } from "../parts/back";
import { Page, Txt } from "../parts/ui";
import { useTheme } from "../theme";

export default function Missing() {
  const theme = useTheme();
  return <Page title="Not found" head={<><Back /><Txt kind="title" level={1} color={theme.black}>This page is not here</Txt></>}><Txt>The address is wrong.</Txt></Page>;
}

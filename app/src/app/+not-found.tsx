import { Shell } from "../parts/shell";
import { Txt } from "../parts/ui";

export default function Missing() {
  return <Shell isBack title="This page is not here"><Txt>The address is wrong, or the page is gone.</Txt></Shell>;
}

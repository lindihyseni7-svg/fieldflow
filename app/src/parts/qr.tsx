import qrcode from "qrcode-generator";
import { useMemo } from "react";
import Svg, { Path, Rect } from "react-native-svg";

/** Always dark on white, because a phone has to read it. */
export function Qr({ text, size = 190, label }: { text: string; size?: number; label: string }) {
  const { count, path } = useMemo(() => {
    const code = qrcode(0, "M");
    code.addData(text);
    code.make();
    const count = code.getModuleCount();
    let path = "";
    for (let y = 0; y < count; y++) for (let x = 0; x < count; x++) if (code.isDark(y, x)) path += `M${x + 2} ${y + 2}h1v1h-1z`;
    return { count: count + 4, path };
  }, [text]);
  return <Svg role="img" aria-label={label} width={size} height={size} viewBox={`0 0 ${count} ${count}`}><Rect width={count} height={count} rx={1.5} fill="#ffffff" /><Path d={path} fill="#10243a" /></Svg>;
}

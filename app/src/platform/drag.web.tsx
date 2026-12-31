import { useState, type CSSProperties, type ReactNode } from "react";
import { StyleSheet, type StyleProp, type ViewStyle } from "react-native";

const css = (style: StyleProp<ViewStyle>) => ({ display: "flex", flexDirection: "column", boxSizing: "border-box", minWidth: 0, ...StyleSheet.flatten(style) }) as CSSProperties;

export function Draggable({ id, isOff = false, children, style }: { id: string; isOff?: boolean; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <div draggable={!isOff} onDragStart={(event) => { event.dataTransfer.setData("text/plain", id); event.dataTransfer.effectAllowed = "move"; }} style={{ ...css(style), cursor: isOff ? undefined : "grab" }}>{children}</div>;
}

/** `y` is where the job was let go, counted from the top of the field. */
export function DropZone({ onDrop, children, style, overColor }: { onDrop: (id: string, y: number) => void; children?: ReactNode; style?: StyleProp<ViewStyle>; overColor?: string }) {
  const [isOver, setIsOver] = useState(false);
  return (
    <div style={{ ...css(style), ...(isOver && { backgroundColor: overColor }) }}
      onDragOver={(event) => { event.preventDefault(); setIsOver(true); }}
      onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsOver(false); }}
      onDrop={(event) => { event.preventDefault(); setIsOver(false); const id = event.dataTransfer.getData("text/plain"); if (id) onDrop(id, event.clientY - event.currentTarget.getBoundingClientRect().top); }}>{children}</div>
  );
}

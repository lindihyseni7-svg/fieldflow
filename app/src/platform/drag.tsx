import type { ReactNode } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";

/** Pulling with a mouse is only for a computer. On a phone, people press the job and choose. */
export const Draggable = ({ children, style }: { id: string; isOff?: boolean; children: ReactNode; style?: StyleProp<ViewStyle> }) => <View style={style}>{children}</View>;
export const DropZone = ({ children, style }: { onDrop: (id: string, y: number) => void; children?: ReactNode; style?: StyleProp<ViewStyle>; overColor?: string }) => <View style={style}>{children}</View>;

import { useColorScheme } from "react-native";

/** Like the clothes of people who work at a road: orange that nobody overlooks, and black. */
const shared = { orange: "#ff6a13", black: "#15130f" };
const light = { ...shared, page: "#e3e6e8", paper: "#ffffff", ink: "#15130f", quiet: "#555b60", line: "#c5cacd", bad: "#b3201a", good: "#1b6a3a", accent: "#a33c00" };
const dark: typeof light = { ...shared, page: "#101213", paper: "#1c1f21", ink: "#f1f2f2", quiet: "#a8aeb2", line: "#3a4044", bad: "#ff8f86", good: "#6fd194", accent: "#ff8a45" };
export type Theme = typeof light;
export const useTheme = (): Theme => useColorScheme() === "dark" ? dark : light;

export const fonts = { text: "Barlow-Medium", strong: "Barlow-Bold", sign: "BarlowCondensed-Bold" };

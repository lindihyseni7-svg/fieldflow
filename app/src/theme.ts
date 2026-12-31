import { useColorScheme } from "react-native";
import type { JobType } from "./core/types";

/** A clear morning: light blue, dark blue letters, and yellow for what matters. */
const shared = { blue: "#0b63ce", sun: "#ffc83d", navy: "#10243a", white: "#ffffff" };
const light = {
  ...shared, page: "#eaf2f8", paper: "#ffffff", soft: "#f2f7fb", ink: "#10243a", quiet: "#4d6176", line: "#d3e0eb", edge: "#7b8fa3", accent: "#0a58b8", good: "#12704a", goodSoft: "#d8f2e5", bad: "#b3261e", badSoft: "#fde4e1", sunSoft: "#fff3cf", blueSoft: "#dcebfd",
  types: { Water: ["#d7e9ff", "#0a4f9e"], Heating: ["#ffe0d4", "#a13208"], Electric: ["#ffeeb8", "#6f4b00"], Other: ["#e7e1fa", "#553f9c"] } as Record<JobType, [string, string]>,
};
const dark: typeof light = {
  ...shared, page: "#0a1521", paper: "#13243a", soft: "#1a2e47", ink: "#eaf2f8", quiet: "#a9bccd", line: "#2a405a", edge: "#7f95ab", accent: "#86bcff", good: "#74dba9", goodSoft: "#143f33", bad: "#ffa198", badSoft: "#4a2024", sunSoft: "#43361a", blueSoft: "#153a66",
  types: { Water: ["#143e6e", "#a5cdff"], Heating: ["#552817", "#ffbda3"], Electric: ["#4a3a10", "#ffda7c"], Other: ["#392e63", "#cfc0ff"] },
};
export type Theme = typeof light;
export const useTheme = (): Theme => useColorScheme() === "dark" ? dark : light;

export const fonts = { text: "Figtree-Medium", strong: "Figtree-Bold", head: "Bricolage-Bold" };

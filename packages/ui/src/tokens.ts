export const PROJECT_COLORS = [
  "#4f46e5", // indigo
  "#0891b2", // cyan
  "#059669", // emerald
  "#d97706", // amber
  "#dc2626", // red
  "#db2777", // pink
  "#7c3aed", // violet
  "#475569", // slate
] as const;

export type ProjectColor = (typeof PROJECT_COLORS)[number];

// RASID palette (spec §3). Inline — mobile must not depend on the web ui pkg.
export const colors = {
  navy: "#1A3A6B",
  navyDark: "#12294D",
  gold: "#C8961E",
  surface: "#F2F4F8",
  success: "#2E7D32",
  warning: "#B26A00",
  danger: "#B3261E",
  white: "#FFFFFF",
} as const;

// Minimum touch target for field UX (spec §3).
export const TOUCH = 48;

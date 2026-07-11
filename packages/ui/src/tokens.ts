/** RASID design tokens — RASID_BUILD_SPEC.md §3. Single source for JS consumers. */
export const colors = {
  navy: "#1A3A6B",
  navyDark: "#12294D",
  gold: "#C8961E",
  surface: "#F2F4F8",
  success: "#2E7D32",
  warning: "#B26A00",
  danger: "#B3261E",
} as const;

export const fontStack =
  "Segoe UI, Tahoma, 'Noto Sans Arabic', system-ui, sans-serif";

/** Minimum touch target for field UX (spec §3). */
export const MIN_TOUCH_TARGET_PX = 48;

/**
 * RASID shared Tailwind preset — design tokens from RASID_BUILD_SPEC.md §3.
 * Consume via: `presets: [require("@rasid/config/tailwind")]`
 */
/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: "#1A3A6B",
          dark: "#12294D",
        },
        gold: "#C8961E",
        surface: "#F2F4F8",
        success: "#2E7D32",
        warning: "#B26A00",
        danger: "#B3261E",
      },
      fontFamily: {
        sans: [
          "Segoe UI",
          "Tahoma",
          "Noto Sans Arabic",
          "system-ui",
          "sans-serif",
        ],
      },
      borderRadius: {
        card: "0.75rem",
      },
    },
  },
  plugins: [],
};

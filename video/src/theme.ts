import { continueRender, delayRender, staticFile } from "remotion";

// Brand tokens — mirror packages/ui/src/tokens.ts (RASID_BUILD_SPEC.md §3)
export const colors = {
  navy: "#1A3A6B",
  navyDark: "#12294D",
  ink: "#0B1A33",
  gold: "#C8961E",
  goldSoft: "#E6C06A",
  surface: "#F2F4F8",
  success: "#2E7D32",
  warning: "#B26A00",
  danger: "#B3261E",
  white: "#FFFFFF",
} as const;

// Fonts are bundled in public/fonts (Google Fonts, OFL) so renders work offline.
const FONTS = [
  { family: "RasidKufi", file: "kufi-700.woff2", weight: "700" },
  { family: "RasidKufi", file: "kufi-900.woff2", weight: "900" },
  { family: "RasidSans", file: "sans-400.woff2", weight: "400" },
  { family: "RasidSans", file: "sans-600.woff2", weight: "600" },
  { family: "RasidSans", file: "sans-700.woff2", weight: "700" },
];

const handle = delayRender("Loading Arabic fonts");
Promise.all(
  FONTS.map(async ({ family, file, weight }) => {
    const face = new FontFace(family, `url(${staticFile(`fonts/${file}`)}) format("woff2")`, { weight });
    await face.load();
    document.fonts.add(face);
  }),
)
  .then(() => continueRender(handle))
  .catch((err) => {
    console.error(err);
    continueRender(handle);
  });

const fallback = "'Segoe UI', Tahoma, system-ui, sans-serif";
export const display = `RasidKufi, ${fallback}`;
export const body = `RasidSans, ${fallback}`;

export const FPS = 30;
export const TRANSITION = 15;

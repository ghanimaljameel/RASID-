# RASID videos (Remotion)

Promo/social videos for RASID, built in React with [Remotion](https://www.remotion.dev).
Standalone npm project, kept out of the pnpm workspace on purpose.

```bash
cd video
npm install
npm run studio   # live editor at http://localhost:3000
npm run render   # -> out/rasid-reel.mp4
npm run still    # -> out/thumb.png
```

On machines that can't download Remotion's Chrome (sandboxed/offline), point it at a local one:
`REMOTION_BROWSER=/path/to/chrome-headless-shell npm run render`

## RasidReel — 24s, 1920×1080, Arabic (RTL)

| # | Scene | File |
|---|-------|------|
| 1 | Hook: «موقعك شغّال هسّه… بس منو يشوفه؟» | `src/scenes/Hook.tsx` |
| 2 | Problem: 3 pain cards | `src/scenes/Problem.tsx` |
| 3 | Reveal: radar + «راصد» | `src/scenes/Reveal.tsx` |
| 4 | Field app: voice report, offline → synced | `src/scenes/FieldApp.tsx` |
| 5 | Owner dashboard: live stats | `src/scenes/Dashboard.tsx` |
| 6 | CTA: «احجز عرض تجريبي» | `src/scenes/Cta.tsx` |

Scene lengths and transitions: `src/RasidReel.tsx`. Brand colours mirror `packages/ui/src/tokens.ts`.
Fonts (Noto Kufi Arabic, Noto Sans Arabic — SIL OFL) are bundled in `public/fonts`.
Dashboard numbers are demo data.

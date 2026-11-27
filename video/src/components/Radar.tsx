import { useCurrentFrame } from "remotion";
import { colors } from "../theme";

/** Radar sweep — the "راصد" (observer) motif. */
export const Radar: React.FC<{ size: number; opacity?: number }> = ({ size, opacity = 1 }) => {
  const f = useCurrentFrame();
  const angle = f * 4;
  const blips = [
    { r: 0.32, a: 40 },
    { r: 0.62, a: 150 },
    { r: 0.45, a: 255 },
    { r: 0.78, a: 320 },
  ];
  return (
    <div style={{ position: "relative", width: size, height: size, opacity }}>
      <svg width={size} height={size} viewBox="-100 -100 200 200" style={{ position: "absolute" }}>
        {[25, 50, 75, 98].map((r) => (
          <circle key={r} r={r} fill="none" stroke={colors.gold} strokeOpacity={0.35} strokeWidth={0.6} />
        ))}
        <line x1={-98} x2={98} y1={0} y2={0} stroke={colors.gold} strokeOpacity={0.2} strokeWidth={0.5} />
        <line y1={-98} y2={98} x1={0} x2={0} stroke={colors.gold} strokeOpacity={0.2} strokeWidth={0.5} />
        {blips.map((b, i) => {
          const since = (((angle - b.a) % 360) + 360) % 360; // degrees since sweep passed
          const o = Math.max(0, 1 - since / 220);
          const rad = ((b.a - 90) * Math.PI) / 180;
          return (
            <circle key={i} cx={Math.cos(rad) * b.r * 98} cy={Math.sin(rad) * b.r * 98} r={3} fill={colors.goldSoft} opacity={o} />
          );
        })}
      </svg>
      <div
        style={{
          position: "absolute",
          inset: 0,
          borderRadius: "50%",
          background: `conic-gradient(from ${angle}deg, transparent 0deg, transparent 285deg, rgba(200,150,30,0.6) 360deg)`,
          maskImage: "radial-gradient(circle, black 69%, transparent 70%)",
          WebkitMaskImage: "radial-gradient(circle, black 69%, transparent 70%)",
        }}
      />
    </div>
  );
};

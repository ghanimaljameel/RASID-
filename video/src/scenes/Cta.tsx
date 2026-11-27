import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { Radar } from "../components/Radar";
import { colors, display } from "../theme";

export const Cta: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const logo = spring({ frame: f - 4, fps, config: { damping: 12 } });
  const sub = spring({ frame: f - 18, fps, config: { damping: 14 } });
  const btn = spring({ frame: f - 32, fps, config: { damping: 10 } });
  const glow = 0.5 + 0.5 * Math.sin(f / 5);
  const out = interpolate(f, [105, 120], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", opacity: out }}>
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
        <Radar size={1000} opacity={0.35} />
      </AbsoluteFill>
      <div style={{ textAlign: "center" }}>
        <div style={{ fontFamily: display, fontWeight: 900, fontSize: 170, color: colors.white, lineHeight: 1.15, transform: `scale(${0.6 + logo * 0.4})`, opacity: logo }}>
          راصد
        </div>
        <div style={{ fontSize: 40, color: "rgba(255,255,255,0.8)", opacity: sub, marginTop: 6 }}>
          رقابة المواقع والسلامة وذكاء المشاريع · من <span style={{ color: colors.gold, fontWeight: 700 }}>رقيب</span>
        </div>
        <div
          style={{
            display: "inline-block",
            marginTop: 56,
            padding: "26px 70px",
            borderRadius: 999,
            background: colors.gold,
            color: colors.ink,
            fontFamily: display,
            fontWeight: 900,
            fontSize: 50,
            transform: `scale(${btn})`,
            boxShadow: `0 0 ${30 + glow * 40}px rgba(200,150,30,${0.4 + glow * 0.3})`,
          }}
        >
          احجز عرض تجريبي
        </div>
      </div>
    </AbsoluteFill>
  );
};

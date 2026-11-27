import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { Words } from "../components/Words";
import { Icon } from "../components/Icons";
import { colors, display } from "../theme";

const PAINS = [
  { icon: "paper" as const, title: "تقارير ورقية تضيع", note: "ما توصل للمالك" },
  { icon: "alert" as const, title: "حوادث ما تنسجّل", note: "ولا أحد يتعلّم منها" },
  { icon: "chart" as const, title: "إنجاز بلا دليل", note: "نسب على الورق بس" },
];

export const Problem: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", gap: 70 }}>
      <Words
        text="الموقع بدون رقابة يعني…"
        style={{ fontFamily: display, fontWeight: 700, fontSize: 72, color: colors.white }}
      />
      <div style={{ display: "flex", gap: 48 }}>
        {PAINS.map((p, i) => {
          const s = spring({ frame: f - 18 - i * 12, fps, config: { damping: 13 } });
          const strike = interpolate(f, [80 + i * 8, 100 + i * 8], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          });
          return (
            <div
              key={i}
              style={{
                width: 500,
                padding: "44px 40px",
                borderRadius: 28,
                background: "rgba(255,255,255,0.06)",
                border: `2px solid rgba(179,38,30,${0.3 + strike * 0.5})`,
                boxShadow: "0 30px 60px rgba(0,0,0,0.35)",
                transform: `translateY(${(1 - s) * 120}px) scale(${0.85 + s * 0.15})`,
                opacity: s,
                textAlign: "center",
              }}
            >
              <Icon name={p.icon} size={88} color={colors.gold} />
              <div style={{ fontFamily: display, fontWeight: 700, fontSize: 44, color: colors.white, marginTop: 18, whiteSpace: "nowrap" }}>
                {p.title}
              </div>
              <div style={{ fontSize: 32, color: "rgba(255,255,255,0.65)", marginTop: 12 }}>{p.note}</div>
              <div
                style={{
                  marginTop: 26,
                  height: 6,
                  borderRadius: 3,
                  background: colors.danger,
                  width: `${strike * 100}%`,
                  marginInlineStart: "auto",
                  marginInlineEnd: "auto",
                }}
              />
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

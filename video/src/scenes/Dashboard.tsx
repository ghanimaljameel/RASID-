import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { Words } from "../components/Words";
import { colors, display } from "../theme";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const fmt = (n: number) => Math.round(n).toLocaleString("en-US");

const STATS = [
  { label: "العمّال بالموقع", value: 1247, suffix: "", color: colors.navy },
  { label: "نسبة الإنجاز", value: 63, suffix: "%", color: colors.success },
  { label: "تقارير اليوم", value: 38, suffix: "", color: colors.gold },
  { label: "ملاحظات سلامة مفتوحة", value: 4, suffix: "", color: colors.danger },
];
const ZONES = [
  { z: "المنطقة A", p: 82 },
  { z: "المنطقة B", p: 63 },
  { z: "المنطقة C", p: 47 },
  { z: "المنطقة D", p: 29 },
];
const FEED = [
  { t: "تقرير يومي جديد — المنطقة B", c: colors.success, at: 70 },
  { t: "تصريح عمل على ارتفاع بانتظار الموافقة", c: colors.warning, at: 88 },
  { t: "ملاحظة سلامة: حاجز ناقص — الطابق ٣", c: colors.danger, at: 106 },
];

export const Dashboard: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const win = spring({ frame: f - 6, fps, config: { damping: 16 } });
  const count = interpolate(f, [22, 75], [0, 1], { ...clamp, easing: (t) => 1 - Math.pow(1 - t, 3) });
  const live = 0.5 + 0.5 * Math.sin(f / 4);

  return (
    <AbsoluteFill style={{ alignItems: "center", paddingTop: 40 }}>
      <Words
        text="وإنت تشوف كلشي… مباشر"
        highlight={["مباشر"]}
        highlightColor={colors.gold}
        style={{ fontFamily: display, fontWeight: 900, fontSize: 70, color: colors.white }}
      />
      <div
        style={{
          marginTop: 34,
          width: 1640,
          height: 800,
          borderRadius: 26,
          overflow: "hidden",
          background: colors.surface,
          boxShadow: "0 50px 120px rgba(0,0,0,0.55)",
          transform: `translateY(${(1 - win) * 400}px) perspective(2000px) rotateX(${(1 - win) * 18}deg)`,
          opacity: win,
        }}
      >
        <div style={{ height: 46, background: "#E2E7EF", display: "flex", alignItems: "center", gap: 10, padding: "0 20px", direction: "ltr" }}>
          {["#FF5F57", "#FEBC2E", "#28C840"].map((c) => (
            <div key={c} style={{ width: 14, height: 14, borderRadius: 7, background: c }} />
          ))}
          <div style={{ marginLeft: 20, fontSize: 18, color: "#5B6B85" }}>owner.rasid.app</div>
        </div>
        <div style={{ padding: "22px 40px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div>
              <div style={{ fontFamily: display, fontWeight: 700, fontSize: 38, color: colors.navyDark }}>لوحة المالك</div>
              <div style={{ fontSize: 22, color: "#5B6B85" }}>مشروع برج الكرادة السكني · بغداد</div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 24, fontWeight: 700, color: colors.danger }}>
              <div style={{ width: 14, height: 14, borderRadius: 7, background: colors.danger, opacity: live }} />
              مباشر
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 22, marginTop: 20 }}>
            {STATS.map((s, i) => {
              const a = spring({ frame: f - 14 - i * 5, fps, config: { damping: 14 } });
              return (
                <div
                  key={i}
                  style={{
                    background: colors.white,
                    borderRadius: 20,
                    padding: "16px 24px",
                    borderInlineStart: `8px solid ${s.color}`,
                    boxShadow: "0 6px 18px rgba(18,41,77,0.08)",
                    opacity: a,
                    transform: `translateY(${(1 - a) * 30}px)`,
                  }}
                >
                  <div style={{ fontSize: 22, color: "#5B6B85", fontWeight: 600 }}>{s.label}</div>
                  <div style={{ fontFamily: display, fontWeight: 900, fontSize: 54, color: s.color, direction: "ltr", textAlign: "right" }}>
                    {fmt(s.value * count)}
                    {s.suffix}
                  </div>
                </div>
              );
            })}
          </div>

          <div style={{ display: "flex", gap: 22, marginTop: 22 }}>
            <div style={{ flex: 1.2, background: colors.white, borderRadius: 20, padding: "22px 28px", boxShadow: "0 6px 18px rgba(18,41,77,0.08)" }}>
              <div style={{ fontSize: 26, fontWeight: 700, color: colors.navyDark, marginBottom: 14 }}>الإنجاز الموثّق حسب المنطقة</div>
              {ZONES.map((z, i) => {
                const w = interpolate(f, [35 + i * 6, 85 + i * 6], [0, z.p], { ...clamp, easing: (t) => 1 - Math.pow(1 - t, 3) });
                return (
                  <div key={i} style={{ display: "flex", alignItems: "center", gap: 16, marginTop: 12 }}>
                    <div style={{ width: 140, fontSize: 22, color: "#3A4A66" }}>{z.z}</div>
                    <div style={{ flex: 1, height: 24, borderRadius: 12, background: "#E6EAF1", overflow: "hidden" }}>
                      <div style={{ width: `${w}%`, height: "100%", borderRadius: 12, background: `linear-gradient(270deg, ${colors.navy}, ${colors.gold})` }} />
                    </div>
                    <div style={{ width: 70, fontSize: 22, fontWeight: 700, color: colors.navyDark, direction: "ltr", textAlign: "right" }}>{Math.round(w)}%</div>
                  </div>
                );
              })}
            </div>
            <div style={{ flex: 1, background: colors.white, borderRadius: 20, padding: "22px 28px", boxShadow: "0 6px 18px rgba(18,41,77,0.08)" }}>
              <div style={{ fontSize: 26, fontWeight: 700, color: colors.navyDark, marginBottom: 8 }}>آخر النشاطات</div>
              {FEED.map((e, i) => {
                const a = spring({ frame: f - e.at, fps, config: { damping: 14 } });
                return (
                  <div
                    key={i}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 14,
                      marginTop: 12,
                      padding: "12px 16px",
                      borderRadius: 14,
                      background: "#F6F8FB",
                      opacity: a,
                      transform: `translateX(${(1 - a) * -80}px)`,
                    }}
                  >
                    <div style={{ width: 14, height: 14, borderRadius: 7, background: e.c, flexShrink: 0 }} />
                    <div style={{ fontSize: 22, color: colors.navyDark }}>{e.t}</div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

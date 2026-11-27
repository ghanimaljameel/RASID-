import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { Icon } from "../components/Icons";
import { Words } from "../components/Words";
import { colors, display } from "../theme";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const TRANSCRIPT = "اليوم صبّينا سقف الطابق الثالث، ١٨ عامل بالموقع، وماكو إصابات.";
const SYNC_AT = 112;

const Item: React.FC<{ title: string; synced: boolean; appear: number }> = ({ title, synced, appear }) => (
  <div
    style={{
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      background: colors.white,
      borderRadius: 18,
      padding: "18px 20px",
      boxShadow: "0 4px 12px rgba(18,41,77,0.08)",
      opacity: appear,
      transform: `translateY(${(1 - appear) * 20}px)`,
    }}
  >
    <span style={{ fontSize: 22, fontWeight: 600, color: colors.navyDark, whiteSpace: "nowrap" }}>{title}</span>
    <span
      style={{
        fontSize: 18,
        fontWeight: 700,
        whiteSpace: "nowrap",
        padding: "6px 14px",
        borderRadius: 999,
        color: synced ? colors.success : colors.warning,
        background: synced ? "rgba(46,125,50,0.12)" : "rgba(178,106,0,0.12)",
      }}
    >
      {synced ? "✓ انرفع" : "بالانتظار"}
    </span>
  </div>
);

export const FieldApp: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const phone = spring({ frame: f - 4, fps, config: { damping: 15 } });
  const recording = f > 18 && f < 80;
  const typed = Math.floor(interpolate(f, [30, 85], [0, TRANSCRIPT.length], clamp));
  const synced = f >= SYNC_AT;
  const pulse = recording ? 1 + 0.12 * Math.sin(f / 3) : 1;

  return (
    <AbsoluteFill style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 140 }}>
      {/* copy (first child = right side in RTL) */}
      <div style={{ width: 760 }}>
        <div style={{ fontSize: 30, fontWeight: 700, color: colors.gold, marginBottom: 12 }}>راصد فيلد · للفورمن</div>
        <Words
          text="الفورمن يسجّل تقريره بصوته"
          start={6}
          highlight={["بصوته"]}
          highlightColor={colors.gold}
          style={{ fontFamily: display, fontWeight: 900, fontSize: 76, lineHeight: 1.35, color: colors.white, justifyContent: "flex-start" }}
        />
        <div style={{ display: "flex", gap: 18, marginTop: 40, flexWrap: "wrap" }}>
          {[
            { i: "mic" as const, t: "بالصوت" },
            { i: "wifiOff" as const, t: "بدون إنترنت" },
            { i: "camera" as const, t: "صور وأدلة" },
          ].map((c, k) => {
            const s = spring({ frame: f - 40 - k * 10, fps, config: { damping: 14 } });
            return (
              <div
                key={k}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  padding: "14px 26px",
                  borderRadius: 999,
                  border: `2px solid ${colors.gold}`,
                  color: colors.white,
                  fontSize: 32,
                  fontWeight: 600,
                  opacity: s,
                  transform: `scale(${0.8 + 0.2 * s})`,
                }}
              >
                <Icon name={c.i} size={34} />
                {c.t}
              </div>
            );
          })}
        </div>
      </div>

      {/* phone */}
      <div
        style={{
          width: 470,
          height: 900,
          borderRadius: 64,
          padding: 16,
          background: "#0A0F1A",
          boxShadow: "0 50px 100px rgba(0,0,0,0.5), inset 0 0 0 2px rgba(255,255,255,0.08)",
          transform: `translateY(${(1 - phone) * 300}px) rotate(${(1 - phone) * -8}deg)`,
        }}
      >
        <div style={{ width: "100%", height: "100%", borderRadius: 50, overflow: "hidden", background: colors.surface, display: "flex", flexDirection: "column" }}>
          <div style={{ background: colors.navy, padding: "46px 28px 24px", color: colors.white }}>
            <div style={{ fontFamily: display, fontWeight: 700, fontSize: 32 }}>التقرير اليومي</div>
            <div style={{ fontSize: 20, opacity: 0.75, marginTop: 4 }}>المنطقة B · الطابق الثالث</div>
          </div>
          <div
            style={{
              padding: "10px 24px",
              fontSize: 19,
              fontWeight: 700,
              color: colors.white,
              background: synced ? colors.success : colors.warning,
              display: "flex",
              alignItems: "center",
              gap: 10,
            }}
          >
            <Icon name={synced ? "check" : "wifiOff"} size={22} color={colors.white} />
            {synced ? "متصل — تم رفع كل شي" : "غير متصل — محفوظ على الجهاز"}
          </div>
          <div style={{ padding: 22, display: "flex", flexDirection: "column", gap: 16 }}>
            <div style={{ background: colors.white, borderRadius: 22, padding: 22, boxShadow: "0 4px 12px rgba(18,41,77,0.08)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
                <div
                  style={{
                    width: 78,
                    height: 78,
                    borderRadius: "50%",
                    background: recording ? colors.danger : colors.navy,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    transform: `scale(${pulse})`,
                    boxShadow: recording ? "0 0 0 10px rgba(179,38,30,0.18)" : "none",
                  }}
                >
                  <Icon name="mic" size={40} color={colors.white} />
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 5, height: 60 }}>
                  {Array.from({ length: 20 }).map((_, k) => {
                    const h = recording ? 12 + Math.abs(Math.sin(f / 2.5 + k * 0.9)) * 44 : 8;
                    return <div key={k} style={{ width: 6, height: h, borderRadius: 3, background: recording ? colors.danger : "#C9D1DE" }} />;
                  })}
                </div>
              </div>
              <div style={{ marginTop: 16, fontSize: 23, lineHeight: 1.6, color: colors.navyDark, minHeight: 112 }}>
                {TRANSCRIPT.slice(0, typed)}
                {typed > 0 && typed < TRANSCRIPT.length ? <span style={{ color: colors.gold }}>▍</span> : null}
              </div>
            </div>
            <Item title="🧱 صب السقف ٦٠٪" synced={synced} appear={interpolate(f, [86, 96], [0, 1], clamp)} />
            <Item title="📷 ٤ صور للموقع" synced={synced} appear={interpolate(f, [92, 102], [0, 1], clamp)} />
            <Item title="🦺 ملاحظة سلامة" synced={f >= SYNC_AT + 6} appear={interpolate(f, [98, 108], [0, 1], clamp)} />
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

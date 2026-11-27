import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { Words } from "../components/Words";
import { colors, display } from "../theme";

export const Hook: React.FC = () => {
  const f = useCurrentFrame();
  const line = interpolate(f, [40, 70], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", gap: 36 }}>
      <Words
        text="موقعك شغّال هسّه…"
        style={{ fontFamily: display, fontWeight: 900, fontSize: 120, color: colors.white }}
      />
      <div style={{ width: 520 * line, height: 6, borderRadius: 3, background: colors.gold }} />
      <Words
        text="بس منو يشوفه؟"
        start={48}
        stagger={6}
        highlight={["منو"]}
        highlightColor={colors.gold}
        style={{ fontFamily: display, fontWeight: 700, fontSize: 96, color: colors.white }}
      />
    </AbsoluteFill>
  );
};

import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { Radar } from "../components/Radar";
import { Words } from "../components/Words";
import { colors, display } from "../theme";

export const Reveal: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const logo = spring({ frame: f - 8, fps, config: { damping: 11, mass: 0.8 } });
  const radarIn = interpolate(f, [0, 20], [0, 1], { extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
        <div style={{ transform: `scale(${0.6 + radarIn * 0.4})` }}>
          <Radar size={860} opacity={radarIn * 0.9} />
        </div>
      </AbsoluteFill>
      <div style={{ textAlign: "center", transform: `scale(${0.4 + logo * 0.6})`, opacity: logo }}>
        <div
          style={{
            fontFamily: display,
            fontWeight: 900,
            fontSize: 230,
            lineHeight: 1.1,
            color: colors.white,
            textShadow: `0 0 60px rgba(200,150,30,0.55)`,
          }}
        >
          راصد
        </div>
        <div style={{ fontFamily: display, fontWeight: 700, fontSize: 40, letterSpacing: 18, color: colors.gold, direction: "ltr" }}>
          RASID
        </div>
      </div>
      <div style={{ position: "absolute", bottom: 120 }}>
        <Words
          text="عينك على الموقع… بكل وقت"
          start={34}
          highlight={["عينك"]}
          highlightColor={colors.gold}
          style={{ fontFamily: display, fontWeight: 700, fontSize: 60, color: colors.white }}
        />
      </div>
    </AbsoluteFill>
  );
};

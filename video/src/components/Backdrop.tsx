import { AbsoluteFill, useCurrentFrame } from "remotion";
import { colors } from "../theme";

/** Navy blueprint grid that drifts slowly for the whole reel. */
export const Backdrop: React.FC = () => {
  const f = useCurrentFrame();
  const shift = (f * 0.4) % 80;
  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(1200px 800px at 70% 30%, ${colors.navy} 0%, ${colors.navyDark} 55%, ${colors.ink} 100%)`,
      }}
    >
      <AbsoluteFill
        style={{
          backgroundImage: `linear-gradient(rgba(255,255,255,0.045) 1px, transparent 1px),
            linear-gradient(90deg, rgba(255,255,255,0.045) 1px, transparent 1px)`,
          backgroundSize: "80px 80px",
          backgroundPosition: `${shift}px ${shift}px`,
        }}
      />
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse at center, transparent 45%, rgba(0,0,0,0.45) 100%)",
        }}
      />
    </AbsoluteFill>
  );
};

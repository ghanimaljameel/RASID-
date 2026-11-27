import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";

/** Kinetic headline: each word springs up in reading order (right→left). */
export const Words: React.FC<{
  text: string;
  start?: number;
  stagger?: number;
  style?: React.CSSProperties;
  highlight?: string[];
  highlightColor?: string;
}> = ({ text, start = 0, stagger = 4, style, highlight = [], highlightColor }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: "0 0.28em", justifyContent: "center", ...style }}>
      {text.split(" ").map((w, i) => {
        const p = spring({ frame: f - start - i * stagger, fps, config: { damping: 14, mass: 0.6 } });
        return (
          <span
            key={i}
            style={{
              display: "inline-block",
              opacity: interpolate(p, [0, 1], [0, 1]),
              transform: `translateY(${interpolate(p, [0, 1], [40, 0])}px)`,
              filter: `blur(${interpolate(p, [0, 1], [8, 0])}px)`,
              color: highlight.includes(w) ? highlightColor : undefined,
            }}
          >
            {w}
          </span>
        );
      })}
    </div>
  );
};

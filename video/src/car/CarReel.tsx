import { AbsoluteFill, interpolate, Sequence, useCurrentFrame, useVideoConfig } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { Scene3D } from "./Scene3D";
import { Words } from "../components/Words";
import { body, colors, display } from "../theme";
import { DRIVE, T } from "./timeline";

type Cap = { from: number; to: number; title: string; sub?: string; tag?: string; hl?: string[] };
const CAPTIONS: Cap[] = [
  { from: 4, to: T.hook[1], title: "شلون تصنع سيارة…", sub: "وانت ما عندك مخططها؟", hl: ["سيارة…"] },
  { from: T.scan[0], to: T.scan[1], title: "أول شي… نمسحها بالليزر", sub: "ملايين النقاط، وكل نقطة قياس", hl: ["بالليزر"] },
  { from: T.cad[0], to: T.cad[1], title: "من سحابة نقاط… لموديل CAD", sub: "هاي اسمها الهندسة العكسية", tag: "REVERSE ENGINEERING", hl: ["CAD"] },
  { from: T.explode[0], to: T.explode[1], title: "نفكّها قطعة قطعة", sub: "ونفهم شلون كل جزء يشتغل", hl: ["قطعة"] },
  { from: T.stamp[0], to: T.stamp[1], title: "المكبس يطبع الهيكل", sub: "صفايح حديد تصير جسم سيارة", hl: ["المكبس"] },
  { from: T.weld[0], to: T.weld[1], title: "والروبوتات تلحم", sub: "آلاف نقاط اللحام بكل سيارة", hl: ["الروبوتات"] },
  { from: T.paint[0], to: T.paint[1], title: "وبعدين… الصبغ", sub: "طبقة فوگ طبقة", hl: ["الصبغ"] },
  { from: T.reveal[0], to: DRIVE[0], title: "نفس الفكرة…", sub: "بس هالمرة إحنا صنعناها", hl: ["إحنا"] },
  { from: DRIVE[0], to: T.total, title: "يا ريت نشوفها تطلع", sub: "من معاملنا بالعراق", hl: ["بالعراق"] },
];

const STEPS = [
  { t: "مسح", at: T.scan[0] },
  { t: "CAD", at: T.cad[0] },
  { t: "تفكيك", at: T.explode[0] },
  { t: "كبس", at: T.stamp[0] },
  { t: "لحام", at: T.weld[0] },
  { t: "صبغ", at: T.paint[0] },
];

const Caption: React.FC<{ c: Cap }> = ({ c }) => {
  const f = useCurrentFrame();
  const len = c.to - c.from;
  const out = interpolate(f, [len - 8, len], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ alignItems: "center", paddingTop: 210, opacity: out }}>
      <Words
        text={c.title}
        stagger={3}
        highlight={c.hl}
        highlightColor={colors.gold}
        style={{ fontFamily: display, fontWeight: 900, fontSize: 86, lineHeight: 1.3, color: colors.white, padding: "0 60px", textShadow: "0 4px 30px rgba(0,0,0,0.7)" }}
      />
      {c.sub && (
        <Words
          text={c.sub}
          start={10}
          stagger={2}
          style={{ fontFamily: body, fontWeight: 600, fontSize: 46, lineHeight: 1.5, color: "rgba(255,255,255,0.86)", marginTop: 18, padding: "0 80px", textShadow: "0 4px 20px rgba(0,0,0,0.8)" }}
        />
      )}
      {c.tag && (
        <div style={{ direction: "ltr", marginTop: 18, fontFamily: body, fontWeight: 700, fontSize: 30, letterSpacing: 8, color: colors.gold, opacity: interpolate(f, [16, 26], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) }}>
          {c.tag}
        </div>
      )}
    </AbsoluteFill>
  );
};

const Stepper: React.FC = () => {
  const f = useCurrentFrame();
  const show = interpolate(f, [T.scan[0], T.scan[0] + 12, T.reveal[0], T.reveal[0] + 12], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const current = STEPS.reduce((acc, s, i) => (f >= s.at ? i : acc), -1);
  return (
    <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: 170, opacity: show }}>
      <div style={{ display: "flex", gap: 14, direction: "rtl" }}>
        {STEPS.map((s, i) => {
          const on = i === current;
          const done = i < current;
          return (
            <div
              key={s.t}
              style={{
                padding: "12px 22px",
                borderRadius: 999,
                fontFamily: body,
                fontWeight: 700,
                fontSize: 30,
                color: on ? colors.ink : done ? colors.gold : "rgba(255,255,255,0.55)",
                background: on ? colors.gold : "rgba(255,255,255,0.06)",
                border: `2px solid ${on || done ? colors.gold : "rgba(255,255,255,0.18)"}`,
                transform: `scale(${on ? 1.08 : 1})`,
              }}
            >
              {s.t}
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

export const CarReel: React.FC = () => {
  const { width, height } = useVideoConfig();
  const f = useCurrentFrame();
  const fadeOut = interpolate(f, [T.total - 14, T.total], [0, 1], { extrapolateLeft: "clamp" });
  return (
    <AbsoluteFill style={{ backgroundColor: "#05080E", direction: "rtl" }}>
      <ThreeCanvas width={width} height={height} camera={{ fov: 42, near: 0.1, far: 100, position: [9, 2.5, 5] }} gl={{ antialias: true }} onCreated={({ gl }) => { gl.localClippingEnabled = true; }}>
        <Scene3D />
      </ThreeCanvas>
      {/* legibility gradients */}
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(5,8,14,0.85) 0%, rgba(5,8,14,0) 32%, rgba(5,8,14,0) 75%, rgba(5,8,14,0.8) 100%)" }} />
      {CAPTIONS.map((c, i) => (
        <Sequence key={i} from={c.from} durationInFrames={c.to - c.from} layout="none">
          <Caption c={c} />
        </Sequence>
      ))}
      <Stepper />
      <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: 90 }}>
        <div style={{ fontFamily: body, fontSize: 30, color: "rgba(255,255,255,0.75)", opacity: interpolate(f, [DRIVE[0] + 20, DRIVE[0] + 35], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) }}>
          دزّها لواحد يحب السيارات
        </div>
      </AbsoluteFill>
      <AbsoluteFill style={{ backgroundColor: "#000", opacity: fadeOut * 0.0 }} />
    </AbsoluteFill>
  );
};

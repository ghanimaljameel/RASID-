import { AbsoluteFill } from "remotion";
import { TransitionSeries, linearTiming, type TransitionPresentation } from "@remotion/transitions";
// eslint-disable-next-line @typescript-eslint/no-explicit-any
import { fade } from "@remotion/transitions/fade";
import { slide } from "@remotion/transitions/slide";
import { wipe } from "@remotion/transitions/wipe";
import { Backdrop } from "./components/Backdrop";
import { Hook } from "./scenes/Hook";
import { Problem } from "./scenes/Problem";
import { Reveal } from "./scenes/Reveal";
import { FieldApp } from "./scenes/FieldApp";
import { Dashboard } from "./scenes/Dashboard";
import { Cta } from "./scenes/Cta";
import { body, TRANSITION } from "./theme";

const SCENES = [
  { C: Hook, d: 105 },
  { C: Problem, d: 135 },
  { C: Reveal, d: 105 },
  { C: FieldApp, d: 165 },
  { C: Dashboard, d: 165 },
  { C: Cta, d: 120 },
];
// RTL story: things enter from the right
const TRANSITIONS: TransitionPresentation<any>[] = [
  fade(),
  wipe({ direction: "from-right" }),
  slide({ direction: "from-left" }),
  slide({ direction: "from-left" }),
  fade(),
];

export const REEL_DURATION =
  SCENES.reduce((s, x) => s + x.d, 0) - TRANSITIONS.length * TRANSITION;

export const RasidReel: React.FC = () => (
  <AbsoluteFill style={{ direction: "rtl", fontFamily: body }}>
    <Backdrop />
    <TransitionSeries>
      {SCENES.flatMap(({ C, d }, i) => {
        const seq = (
          <TransitionSeries.Sequence key={`s${i}`} durationInFrames={d}>
            <C />
          </TransitionSeries.Sequence>
        );
        return i < TRANSITIONS.length
          ? [
              seq,
              <TransitionSeries.Transition
                key={`t${i}`}
                presentation={TRANSITIONS[i]}
                timing={linearTiming({ durationInFrames: TRANSITION })}
              />,
            ]
          : [seq];
      })}
    </TransitionSeries>
  </AbsoluteFill>
);

import { Composition } from "remotion";
import { RasidReel, REEL_DURATION } from "./RasidReel";
import { FPS } from "./theme";

export const Root: React.FC = () => (
  <Composition
    id="RasidReel"
    component={RasidReel}
    durationInFrames={REEL_DURATION}
    fps={FPS}
    width={1920}
    height={1080}
  />
);

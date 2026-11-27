import { Composition } from "remotion";
import { RasidReel, REEL_DURATION } from "./RasidReel";
import { FPS } from "./theme";
import { CarReel } from "./car/CarReel";
import { T } from "./car/timeline";

export const Root: React.FC = () => (
  <>
  <Composition
    id="RasidReel"
    component={RasidReel}
    durationInFrames={REEL_DURATION}
    fps={FPS}
    width={1920}
    height={1080}
  />
  <Composition
    id="CarReverseEngineering"
    component={CarReel}
    durationInFrames={T.total}
    fps={FPS}
    width={1080}
    height={1920}
  />
  </>
);

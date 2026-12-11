import { Composition } from 'remotion';
import { AIFL_TOTAL } from './aifl/Main';
import { FromMineToGold } from './gold/FromMineToGold';
import { ThemedFilm } from './themes/ThemedFilm';

export const Root: React.FC = () => {
  return (
    <>
      <Composition
        id="AiflPromo"
        component={ThemedFilm}
        defaultProps={{theme: 'ink-press'}}
        durationInFrames={AIFL_TOTAL}
        fps={30}
        width={1920}
        height={1080}
      />
      <Composition
        id="FromMineToGold"
        component={FromMineToGold}
        defaultProps={{poster: false}}
        durationInFrames={1800}
        fps={30}
        width={1920}
        height={1080}
      />
    </>
  );
};

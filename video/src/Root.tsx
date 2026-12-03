import React from 'react';
import { Composition, continueRender, delayRender, staticFile } from 'remotion';
import { Main } from './Main';
import { FPS, TOTAL } from './timeline';

const fontsReady = (() => {
  if (typeof document === 'undefined') return;
  const h = delayRender('fonts');
  const faces = [
    new FontFace('Fraunces', `url(${staticFile('fonts/fraunces.woff2')})`, { weight: '400 700' }),
    new FontFace('Fraunces', `url(${staticFile('fonts/fraunces-italic.woff2')})`, { weight: '300 500', style: 'italic' }),
    new FontFace('Figtree', `url(${staticFile('fonts/figtree.woff2')})`, { weight: '400 800' }),
  ];
  Promise.all(faces.map((f) => f.load().then((ff) => document.fonts.add(ff))))
    .catch(() => {})
    .finally(() => continueRender(h));
})();

export const Root: React.FC = () => {
  void fontsReady;
  return <Composition id="Moonlight" component={Main} durationInFrames={Math.round(TOTAL * FPS)} fps={FPS} width={1920} height={1080} />;
};

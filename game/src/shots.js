// The screenshot scenes behind ?shot=start|cover|harvest|end. Each one stages a fixed garden
// state through the world's own stageScene (the same states a real game reaches), so the frame
// is what the game really looks like and the same seed always gives the same frame.

import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/**
 * Set `garden` to the named scene and return the screen to draw over it and the best score
 * to show. Any other name is the title screen over a fresh garden.
 */
export function stageShot(name, garden) {
  if (name === 'cover') {
    garden.stageScene('cover');
    return { screen: SCREEN_PLAY, best: 518 };
  }
  if (name === 'harvest') {
    garden.stageScene('harvest');
    return { screen: SCREEN_PLAY, best: 518 };
  }
  if (name === 'end') {
    garden.stageScene('end');
    return { screen: SCREEN_OVER, best: 764 };
  }
  garden.reset();
  return { screen: SCREEN_TITLE, best: 518 };
}

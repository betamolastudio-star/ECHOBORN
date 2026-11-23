/** The one StoryUI of the session: the DOM layer outlives scene restarts and the prologue. */
import { StoryUI } from './StoryUI.ts';
import type { UI } from './UI.ts';

let layer: StoryUI | null = null;

export function storyLayer(ui: UI): StoryUI {
  layer ??= new StoryUI(ui, document.getElementById('ui')!);
  return layer;
}

import Phaser from 'phaser';
import { services } from '../game/services.ts';
import { registerTextures } from '../render/textures.ts';
import { hasSeen } from '../story/state.ts';

/**
 * Generates all pixel art at runtime (no image downloads), then starts the game.
 * A brand-new game opens with the prologue (its own small chunk, loaded only then);
 * QA links can skip it with ?prologue=0, and any ?area= jump skips it too.
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('boot');
  }
  create(): void {
    registerTextures(this);
    document.getElementById('boot')?.remove();
    const { save, params } = services();
    const fresh = !save.intro && !hasSeen(save, 'scene:prologue');
    const skip = params.get('prologue') === '0' || params.has('area') || params.has('at');
    if (!fresh || skip) {
      this.scene.start('game');
      return;
    }
    import('./PrologueScene.ts')
      .then(({ PrologueScene }) => {
        if (!this.scene.manager.keys['prologue']) this.scene.add('prologue', PrologueScene, false);
        this.scene.start('prologue', {});
      })
      .catch((err) => {
        // the prologue is a nicety: never let it block the game
        console.error('[echoborn] prologue unavailable', err);
        this.scene.start('game');
      });
  }
}

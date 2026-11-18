import Phaser from 'phaser';
import { registerTextures } from '../render/textures.ts';

/** Generates all pixel art at runtime (no image downloads), then starts the game. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('boot');
  }
  create(): void {
    registerTextures(this);
    document.getElementById('boot')?.remove();
    this.scene.start('game');
  }
}

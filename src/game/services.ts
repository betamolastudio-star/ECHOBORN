import type { Audio } from '../audio/Audio.ts';
import type { Input } from '../input/Input.ts';
import type { CrazyGames } from '../platform/CrazyGames.ts';
import type { DevTelemetry } from '../platform/DevTelemetry.ts';
import type { Persistence } from '../platform/Persistence.ts';
import type { UI } from '../ui/UI.ts';
import type { SaveData } from './save.ts';

export interface Services {
  cg: CrazyGames;
  store: Persistence;
  save: SaveData;
  audio: Audio;
  input: Input;
  ui: UI;
  tele: DevTelemetry;
  debug: boolean;
  params: URLSearchParams;
}

let current: Services | null = null;

export const setServices = (s: Services): void => {
  current = s;
};

export const services = (): Services => {
  if (!current) throw new Error('services not initialised');
  return current;
};

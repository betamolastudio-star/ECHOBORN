import { PAL } from '../art/palette.ts';
import { PC } from '../art/pc.ts';
import { drawGlyph } from '../art/props.ts';
import type { EchoId } from '../sim/echo/types.ts';

const cache = new Map<string, string>();

/** Data-URL for an Echo glyph (12x12 pixel art, scaled up by CSS with pixelated rendering). */
export function glyphUrl(id: EchoId, dim = false): string {
  const key = id + (dim ? ':dim' : '');
  const hit = cache.get(key);
  if (hit) return hit;
  const pc = new PC(12, 12);
  if (dim) drawGlyph(pc, id, 0, 0, 0x3a5060, 0x4d6676);
  else drawGlyph(pc, id, 0, 0);
  pc.outline(PAL.outline);
  const url = pc.toCanvas().toDataURL();
  cache.set(key, url);
  return url;
}

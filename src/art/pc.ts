/**
 * Tiny software pixel canvas. All art in ECHOBORN is drawn with this at boot:
 * original, tiny on disk, and stylistically consistent (one palette, one outline rule).
 */
export type Col = number; // 0xRRGGBB

export class PC {
  readonly w: number;
  readonly h: number;
  readonly data: Uint8ClampedArray;
  /** Drawing offset and clip rectangle (used to draw into atlas cells). */
  ox = 0;
  oy = 0;
  cw: number;
  ch: number;

  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.data = new Uint8ClampedArray(w * h * 4);
    this.cw = w;
    this.ch = h;
  }

  cell(ox: number, oy: number, cw: number, ch: number): this {
    this.ox = ox;
    this.oy = oy;
    this.cw = cw;
    this.ch = ch;
    return this;
  }

  private idx(x: number, y: number): number {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.cw || y >= this.ch) return -1;
    const gx = x + this.ox;
    const gy = y + this.oy;
    if (gx < 0 || gy < 0 || gx >= this.w || gy >= this.h) return -1;
    return (gy * this.w + gx) * 4;
  }

  px(x: number, y: number, c: Col, a = 255): void {
    const i = this.idx(x, y);
    if (i < 0) return;
    if (a >= 255) {
      this.data[i] = (c >> 16) & 255;
      this.data[i + 1] = (c >> 8) & 255;
      this.data[i + 2] = c & 255;
      this.data[i + 3] = 255;
      return;
    }
    // alpha blend over existing
    const k = a / 255;
    const ea = this.data[i + 3] / 255;
    const oa = k + ea * (1 - k);
    if (oa <= 0) return;
    this.data[i] = (((c >> 16) & 255) * k + this.data[i] * ea * (1 - k)) / oa;
    this.data[i + 1] = (((c >> 8) & 255) * k + this.data[i + 1] * ea * (1 - k)) / oa;
    this.data[i + 2] = ((c & 255) * k + this.data[i + 2] * ea * (1 - k)) / oa;
    this.data[i + 3] = oa * 255;
  }

  alpha(x: number, y: number): number {
    const i = this.idx(x, y);
    return i < 0 ? 0 : this.data[i + 3];
  }

  get(x: number, y: number): Col {
    const i = this.idx(x, y);
    if (i < 0) return 0;
    return (this.data[i] << 16) | (this.data[i + 1] << 8) | this.data[i + 2];
  }

  clearPx(x: number, y: number): void {
    const i = this.idx(x, y);
    if (i >= 0) this.data[i + 3] = 0;
  }

  rect(x: number, y: number, w: number, h: number, c: Col, a = 255): void {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, c, a);
  }

  /** Filled ellipse centred on (cx, cy). Half-pixel centres give symmetric shapes. */
  ellipse(cx: number, cy: number, rx: number, ry: number, c: Col, a = 255): void {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x + 0.5 - cx) / rx;
        const dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) this.px(x, y, c, a);
      }
    }
  }

  /** Shaded ball: base, darker lower-right, light upper-left highlight. */
  ball(cx: number, cy: number, rx: number, ry: number, base: Col, dark: Col, light: Col): void {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x + 0.5 - cx) / rx;
        const dy = (y + 0.5 - cy) / ry;
        const d = dx * dx + dy * dy;
        if (d > 1) continue;
        const shade = dx * 0.6 + dy * 0.8; // light from the upper left
        let c = base;
        if (shade > 0.45 || d > 0.8 && shade > 0) c = dark;
        else if (shade < -0.5 && d < 0.6) c = light;
        this.px(x, y, c);
      }
    }
  }

  line(x0: number, y0: number, x1: number, y1: number, c: Col, a = 255): void {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let k = 0; k <= n; k++) this.px(x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n, c, a);
  }

  /** Paints rows of a string map. '.' or ' ' = transparent. */
  map(x: number, y: number, rows: string[], pal: Record<string, Col>, flipX = false): void {
    for (let j = 0; j < rows.length; j++) {
      const r = rows[j];
      for (let i = 0; i < r.length; i++) {
        const ch = r[i];
        if (ch === '.' || ch === ' ') continue;
        const c = pal[ch];
        if (c === undefined) continue;
        this.px(flipX ? x + r.length - 1 - i : x + i, y + j, c);
      }
    }
  }

  /**
   * Adds a 1px outline around opaque pixels in the current cell. `selout` darkens
   * against the neighbouring pixel's colour instead of a flat line (softer, DS-like).
   */
  outline(c: Col, selout = 0): void {
    const add: [number, number, Col][] = [];
    for (let y = 0; y < this.ch; y++) {
      for (let x = 0; x < this.cw; x++) {
        if (this.alpha(x, y) > 0) continue;
        let n: [number, number] | null = null;
        if (this.alpha(x - 1, y) > 128) n = [x - 1, y];
        else if (this.alpha(x + 1, y) > 128) n = [x + 1, y];
        else if (this.alpha(x, y - 1) > 128) n = [x, y - 1];
        else if (this.alpha(x, y + 1) > 128) n = [x, y + 1];
        if (!n) continue;
        add.push([x, y, selout > 0 ? mix(this.get(n[0], n[1]), c, selout) : c]);
      }
    }
    for (const [x, y, col] of add) this.px(x, y, col);
  }

  /** Copies the opaque pixels of a cell, flipped horizontally, into another cell. */
  copyFlip(sx: number, sy: number, dx: number, dy: number, w: number, h: number): void {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const si = ((sy + y) * this.w + sx + x) * 4;
        const di = ((dy + y) * this.w + dx + (w - 1 - x)) * 4;
        for (let k = 0; k < 4; k++) this.data[di + k] = this.data[si + k];
      }
    }
  }

  toCanvas(): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = this.w;
    c.height = this.h;
    const g = c.getContext('2d')!;
    g.putImageData(new ImageData(this.data as unknown as Uint8ClampedArray<ArrayBuffer>, this.w, this.h), 0, 0);
    return c;
  }
}

export const mix = (a: Col, b: Col, t: number): Col => {
  const r = ((a >> 16) & 255) * (1 - t) + ((b >> 16) & 255) * t;
  const g = ((a >> 8) & 255) * (1 - t) + ((b >> 8) & 255) * t;
  const bl = (a & 255) * (1 - t) + (b & 255) * t;
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(bl);
};

export const hex = (c: Col): string => '#' + c.toString(16).padStart(6, '0');

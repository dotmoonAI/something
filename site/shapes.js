// Everything the line can be. A shape is a path, how thick the line is in it, and where it sits.
import { LOGO } from './app/squiggle.js';
import { write } from './letters.js';
export const logo = () => ({ d: LOGO, thick: 6.6 });
export const sign = word => ({ d: write(word), thick: 5.6 });
/** A key you can press. One line, all the way around. */
export const key = () => ({ d: 'M50 0H116C152 0 164 12 164 48S152 96 116 96H48C12 96 0 84 0 48S12 0 48 0H50', thick: 6.4, small: .8, ring: true });
/** Thrown on the floor, never twice the same way. */
export function mess(n) {
  const rnd = k => { const x = Math.sin((n + 1) * 91.7 + k * 47.3) * 43758.5453; return x - Math.floor(x); }, curl = 6 + Math.floor(rnd(1) * 3), way = 1 + Math.floor(rnd(2) * 2), [u, v, w] = [rnd(3) * 6.3, rnd(4) * 6.3, rnd(5) * 6.3]; let d = '';
  for (let i = 0; i <= 260; i++) { const t = i / 260 * Math.PI * 1.9, r = 25 + 9 * Math.sin(2 * t + w); d += `${i ? 'L' : 'M'}${(76 * Math.sin(way * t + u) + r * Math.cos(curl * t)).toFixed(1)} ${(34 * Math.sin((3 - way) * t + v) + r * Math.sin(curl * t)).toFixed(1)}`; } return { d, thick: 5.2 };
}
/** A computer, a wire and a phone. Still one line. */
export const wire = () => ({ d: 'M66 100H18Q0 100 0 82V18Q0 0 18 0H142Q160 0 160 18V82Q160 100 142 100H100C82 100 80 112 80 122C80 142 112 146 134 134S176 116 196 130S226 140 226 112V108H214Q200 108 200 94V26Q200 12 214 12H240Q254 12 254 26V94Q254 108 240 108', thick: 4.3 });
/** What stands around the film. In pixels, so it fits exactly. */
export function frame(w, h, x, y, thick) { const r = Math.min(w, h) * .11, q = r * .2, d = `M${w / 2} 0H${w - r}C${w - q} 0 ${w} ${q} ${w} ${r}V${h - r}C${w} ${h - q} ${w - q} ${h} ${w - r} ${h}H${r}C${q} ${h} 0 ${h - q} 0 ${h - r}V${r}C0 ${q} ${q} 0 ${r} 0H${w / 2}`; return { d, thick, ring: true, box: { x, y, w: w + 2 * thick, h: h + 2 * thick } }; }
/** Before anything: a dot. */
export const dot = () => ({ d: 'M0 0L12 0', thick: 14, still: true });

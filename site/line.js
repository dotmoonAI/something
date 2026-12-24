// The one line of this page. It is always the same 240 points. They only stand somewhere else.
import { clamp, mix } from './app/spring.js';
export const N = 240, LOGO = 'M14 81C19 60 26 35 39 35C52 35 42 81 54 81C66 81 68 35 81 35C94 35 81 81 98 81C122 81 158 60 158 34C158 20 149 13 139 13C122 13 113 35 113 55C113 71 124 81 139 81C155 81 166 73 174 59';
const TAU = Math.PI * 2, soft = k => 1 - (1 - clamp(k)) ** 3, ease = k => { k = clamp(k); return k < .5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2; };
const spring = k => k <= 0 ? 0 : k >= 1 ? 1 : 1 - Math.exp(-6.2 * k) * (Math.cos(k * 7.6) + .95 * Math.sin(k * 7.6)) * (1 - k);
const walk = d => { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); const long = p.getTotalLength(); return Array.from({ length: N }, (_, i) => { const q = p.getPointAtLength(long * i / (N - 1)); return [q.x, q.y]; }); };
const mark = walk(LOGO), every = f => Array.from({ length: N }, (_, i) => f(i / (N - 1), i));

/** Every shape is: where its points are on the screen, and how thick it is. */
export const shapes = {
  /** The logo, as wide as this box. 14 to 174, and as thick as it is drawn. */
  me(r) { const k = r.width / 176, y = r.bottom; return { at: mark.map(([x, h]) => [r.left + (x - 6) * k, y + (h - 89) * k]), thick: 15 * k }; },
  /** A cursor. */
  bar(x, y, h) { const w = h * .115; return { at: every(u => [x, mix(y + h / 2 - w / 2, y - h / 2 + w / 2, u)]), thick: w }; },
  dot(x, y, thick) { return { at: every(() => [x, y]), thick }; },
  /** Drawn without lifting the pen: a stem, a leaf, and five petals around. */
  flower(cx, cy, s, thick) {
    return { at: every(u => {
      if (u < .2) { const k = u / .2; return [cx + s * .2 * (1 - k) ** 2, cy + s * mix(1.02, -.04, k)]; }
      const k = (u - .2) / .8 * TAU, a = Math.PI / 2 + k, r = s * (.40 - .26 * Math.cos(5 * k)), curl = s * .27 * Math.sin(5 * k); return [cx + Math.cos(a) * r + Math.sin(a) * curl, cy - s * .18 + Math.sin(a) * r - Math.cos(a) * curl];
    }), thick };
  },
  /** Around a window, from the middle of its bottom, with corners like the window's own. */
  frame(r, round, thick) {
    const o = thick / 2 - 2, x = r.left - o, y = r.top - o, w = r.width + 2 * o, h = r.height + 2 * o, c = round + o, sides = [w / 2 - c, 0, h - 2 * c, 0, w - 2 * c, 0, h - 2 * c, 0, w / 2 - c], arc = c * 1.66, long = sides.reduce((a, b) => a + b, 0) + 4 * arc;
    const corner = (cx, cy, from, k) => { const a = from - k * Math.PI / 2, p = v => Math.sign(v) * Math.abs(v) ** .62; return [cx + p(Math.cos(a)) * c, cy + p(Math.sin(a)) * c]; };
    return { at: every(u => {
      let d = u * long; const go = (n, f) => { if (d <= n) return f(d / n); d -= n; };
      return go(sides[0], k => [mix(x + w / 2, x + w - c, k), y + h]) ?? go(arc, k => corner(x + w - c, y + h - c, Math.PI / 2, k)) ?? go(sides[2], k => [x + w, mix(y + h - c, y + c, k)]) ?? go(arc, k => corner(x + w - c, y + c, 0, k)) ?? go(sides[4], k => [mix(x + w - c, x + c, k), y]) ?? go(arc, k => corner(x + c, y + c, -Math.PI / 2, k)) ?? go(sides[6], k => [x, mix(y + c, y + h - c, k)]) ?? go(arc, k => corner(x + c, y + h - c, -Math.PI, k)) ?? [mix(x + c, x + w / 2, clamp(d / sides[8])), y + h];
    }), thick };
  },
};
/** From one shape to the next. It is pulled straight, one loop runs through it, and it springs into the other. */
export function between(a, b, k, W, H) {
  if (k <= 0) return a; if (k >= 1) return b; const size = Math.min(W, H) * .085, run = mix(-.25, 1.25, clamp((k - .06) / .8)), far = W < 700 ? .06 : .16, thin = Math.min(W, H) * .02;
  return { thick: k < .5 ? mix(a.thick, thin, ease(k / .42)) : mix(thin, b.thick, ease((k - .56) / .4)), at: a.at.map((p, i) => {
    const u = i / (N - 1), out = ease((k - u * .14) / .3), turn = TAU * ease((u - run) / .3 + .5), back = spring((k - .5 - u * .16) / .34), X = mix(W * far, W * (1 - far), u) + Math.sin(turn) * size, Y = H * .52 + size - (1 - Math.cos(turn)) * size, q = b.at[i];
    return [mix(mix(p[0], X, out), q[0], back), mix(mix(p[1], Y, out), q[1], back)];
  }) };
}
/** The first time you see it: it comes in from the left, and becomes the logo. */
export function arrive(b, k, W, H, y) {
  const size = Math.min(W, H) * .085, run = mix(-.2, 1.25, ease((k - .08) / .72)); return { thick: mix(Math.min(W, H) * .02, b.thick, ease((k - .5) / .4)), at: b.at.map((q, i) => {
    const u = i / (N - 1), come = soft(k / .5), turn = TAU * ease((u - run) / .3 + .5), back = spring((k - .46 - u * .18) / .36), X = mix(-W * .12, mix(W * .1, W * .9, u), come) + Math.sin(turn) * size, Y = y - (1 - Math.cos(turn)) * size; return [mix(X, q[0], back), mix(Y, q[1], back)];
  }) };
}
/** Smooth through all of its points. */
export function path(at) { let d = `M${at[0][0].toFixed(1)} ${at[0][1].toFixed(1)}`; for (let i = 1; i < at.length - 1; i++) d += `Q${at[i][0].toFixed(1)} ${at[i][1].toFixed(1)} ${((at[i][0] + at[i + 1][0]) / 2).toFixed(1)} ${((at[i][1] + at[i + 1][1]) / 2).toFixed(1)}`; const l = at.at(-1); return d + `L${(l[0] + .01).toFixed(2)} ${l[1].toFixed(1)}`; }

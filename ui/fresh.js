// A new version is a button in your note's color. Pressed, that same button grows over everything, and its line draws itself
// as far as the new one has come. The new one opens in that color, and everything shrinks back into the button.
import { Body, clamp, each, mix, pause, still, tween } from './spring.js';
import { LOGO, svg } from './squiggle.js';
import { say } from './say.js';

const TALL = 54, SIDE = 20, SIGN = 42, GAP = 11;
export function freshener({ invoke, listen, settle, oops, colors, phone }) {
  const el = document.createElement('button'), mark = svg('svg', { viewBox: '0 0 188 98' }), text = document.createElement('span'); el.id = 'fresh'; el.hidden = true;
  svg('path', { d: LOGO, class: 'way' }, mark); const line = svg('path', { d: LOGO, pathLength: 1 }, mark); el.append(mark, text); document.body.append(el);
  const far = v => line.setAttribute('stroke-dasharray', v >= 1 ? 'none' : `${v} 2`); let hop = 0, small = false, busy = false, timer;
  const body = new Body({ x: 0, y: 0, w: 0, h: 0, r: 27, k: 0 }, a => {
    const W = innerWidth, H = innerHeight, w = Math.max(0, a.w), h = Math.max(0, a.h), k = clamp(a.k); el.style.clipPath = `inset(${a.y}px ${W - a.x - w}px ${H - a.y - h}px ${a.x}px round ${a.r}px)`;
    const wide = Math.min(mix(SIGN * Math.min(1, h / TALL), Math.min(W * .56, 560), k), Math.max(w * .62, Math.min(w, SIGN)), Math.max(h * 1.2, 1)), x = mix(a.x + Math.min(w / 2, SIDE + SIGN / 2), a.x + w / 2, clamp(k * 5)), y = a.y + h / 2;
    mark.style.transform = `translate(${x}px, ${y - hop * wide * .12}px) scale(${wide / 188 * (1 - hop * .04)}, ${wide / 188 * (1 + hop * .10)}) translate(-94px, -49px)`; mark.style.setProperty('--thick', mix(17, 11, k)); mark.style.setProperty('--way', k);
    text.style.transform = `translate(${a.x + SIDE + SIGN + GAP}px, ${a.y + h / 2}px) translateY(-50%)`; text.style.opacity = clamp((w - SIDE - SIGN - 24) / 60) * clamp(1 - k * 3);
  });
  const touch = document.body.classList.contains('touch'), low = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--low')) || 0;
  const pill = () => { const w = small ? SIDE * 2 + SIGN : SIDE * 2 + SIGN + GAP + text.offsetWidth; return { x: touch ? 18 : innerWidth - w - 26, y: innerHeight - TALL - (touch ? 25 + low() : 26), w, h: TALL, r: 27, k: 0 }; };
  const nothing = () => { const p = pill(); return { ...p, x: p.x + p.w / 2, y: p.y + p.h / 2, w: 0, h: 0 }; }, full = () => ({ x: -90, y: -90, w: innerWidth + 180, h: innerHeight + 180, r: 80, k: 1 });
  const wear = () => { const [paper, ink] = colors(); el.style.background = paper; el.style.color = ink; }, words = t => { text.textContent = say(t); el.setAttribute('aria-label', text.textContent); };
  const jump = () => tween(620, k => { hop = Math.sin(k * Math.PI * 2) * (1 - k) * 1.2; body.draw(body.at); }, { ease: k => k }), write = () => tween(1100, far, { ease: k => k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2 });
  // It never takes the cursor away from what you write.
  el.onpointerdown = e => e.preventDefault(); el.onpointerenter = () => { if (busy || touch) return; clearTimeout(timer); small = false; body.go(pill(), { stiff: 320, loose: .62 }); write(); }; el.onpointerleave = () => { if (!busy) calm(2500); };
  // After a while only the line is left. A phone keeps the word, because it has another button with that line.
  const calm = ms => { clearTimeout(timer); if (!touch) timer = setTimeout(() => { if (busy) return; small = true; body.go(pill(), { stiff: 260, loose: .7 }); }, ms); };
  addEventListener('resize', () => { if (!el.hidden) body.put(busy && body.to.k ? full() : pill()); });
  const hush = e => { if (!busy) return; e.preventDefault(); e.stopImmediatePropagation(); }; for (const kind of ['keydown', 'beforeinput', 'paste', 'drop']) addEventListener(kind, hush, true);

  /** There is a new one. */
  function show() { if (!el.hidden || busy) return; wear(); words('Update'); small = false; el.hidden = false; far(0); body.put(nothing()); body.go(pill(), { stiff: 300, loose: .55 }); pause(180).then(write); calm(9000); }
  async function go() {
    if (busy) return; if (phone) { write(); jump(); return invoke('renew').catch(oops); }
    show(); busy = true; clearTimeout(timer); wear(); el.classList.add('big'); let to = 0, at = 0, done; const all = new Promise(d => { done = d; });
    try {
      await settle(); body.go(full(), { stiff: 120, loose: .95 }); await tween(420, k => far(1 - k));
      const stop = await listen('far', e => { to = Math.max(to, e.payload * .96); }); let here = false;
      const end = each((_, step) => { at = still.matches ? to : Math.min(to, at + Math.max(.0004, (to - at) * step * 5), at + step * .9); if (here && to - at < .004) at = 1; far(at); if (at === 1) { done(); return false; } });
      try { await invoke('renew'); } catch (e) { end(); throw e; } finally { stop(); }
      here = true; to = 1; await all; await jump(); await settle(); await invoke('set', { name: 'fresh', value: colors() }); await invoke('reopen');
    } catch (e) { busy = false; el.classList.remove('big'); small = false; far(1); body.go(pill(), { stiff: 200, loose: .72 }); calm(9000); oops(e); }
  }
  /** This is the new one. It stands there like the old one left, and then makes room. Call `leave` when the window can be seen. */
  function arrive(worn) {
    busy = true; el.classList.add('big'); el.hidden = false; wear(); if (worn?.length === 3 && worn.every(c => /^#[\da-f]{6}$/i.test(c))) { el.style.background = worn[0]; el.style.color = worn[1]; } words('Updated'); small = false; far(1); body.put(full());
    return async function leave() { await pause(380); await jump(); body.go(pill(), { stiff: 170, loose: .74 }); await pause(500); busy = false; await pause(2300); if (busy) return; body.go(nothing(), { stiff: 300, loose: .8, then() { el.hidden = true; el.classList.remove('big'); } }); };
  }
  el.onclick = () => { if (!busy && text.textContent === say('Update')) go(); };
  return { show, go, arrive };
}

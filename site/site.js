// The whole page is one line. You scroll, it becomes the next thing. You can always pull it.
import { clamp, mix, still } from './app/spring.js';
import { rgb, rope } from './rope.js';
import { dot, frame as around, key, logo, mess, sign, wire } from './shapes.js';

const PT = { 'Notes that remember you.': 'Notas que lembram de você.', 'Your name is a drawing.': 'Seu nome é um desenho.', 'So is the name of every note.': 'O nome de cada nota também.', 'Your name': 'Seu nome', 'Write {}.': 'Escreva {}.', 'More than 5,000 names bring their own colors.': 'Mais de 5.000 nomes trazem suas próprias cores.', 'Make a mess.': 'Faça bagunça.', 'It knows where everything is.': 'Ele sabe onde está tudo.', 'Hand it to your phone.': 'Passe para o celular.', 'By wire or Wi-Fi. No cloud in between.': 'Por cabo ou Wi-Fi. Sem nuvem no meio.', 'Press play.': 'Aperte o play.', 'Film': 'Filme', 'Play the film': 'Ver o filme', 'Write something.': 'Escreva algo.', 'Write something, {}.': 'Escreva algo, {}.', 'Free, for Windows and Android.': 'Grátis, para Windows e Android.', 'Something. Notes that remember you.': 'Something. Notas que lembram de você.' };
const html = document.documentElement, $ = id => document.getElementById(id), pt = navigator.language.toLowerCase().startsWith('pt'), say = en => pt ? PT[en] ?? en : en, touch = matchMedia('(hover: none)').matches, smooth = t => t * t * (3 - 2 * t);
if (pt) { html.lang = 'pt-BR'; document.title = say(document.title); for (const e of document.querySelectorAll('[data-t]')) e.textContent = say(e.dataset.t); for (const e of document.querySelectorAll('[data-l]')) e.ariaLabel = say(e.dataset.l); }

// ---- the scenes: the room, the words, the line
const [HERO, TYPE, NAME, BRAND, MESS, WIRE, FILM, END] = [0, 1, 2, 3, 4, 5, 6, 7], look = (light, deep, ink, ...line) => ({ light: rgb(light), deep: rgb(deep), ink, line: line.map(rgb) });
const LOOKS = [look('#ffffff', '#f2f2f6', '#17171b', '#ffb01f', '#ff5a5f', '#e548c7', '#6b6bff'), look('#86d9ff', '#2fb4f6', '#04273c', '#ffd23f', '#ffb52e', '#ffb52e', '#ffd23f'), look('#a98bff', '#7a55f5', '#ffffff', '#ffe14d', '#ff9f43', '#ff5f8f', '#ff86dc'), null, look('#ffe36b', '#ffc41f', '#3a2600', '#ff3d77', '#ff5fa8', '#9a5bff', '#4d7bff'), look('#6cebb6', '#22c48a', '#00301f', '#ffffff', '#f2fffa', '#fffbe0', '#fff0a0'), look('#ffa27a', '#ff6a4d', '#3b0a00', '#ffe14d', '#ffd23f', '#ffd23f', '#ffe14d'), look('#ff96ba', '#ff4f8b', '#ffffff', '#fff07a', '#ffe14d', '#ffcb3d', '#ffae35')];
const BRANDS = [['Spotify', look('#4deb86', '#1ed760', '#04240f', '#ffffff', '#f3fff7', '#e2ffec', '#ffffff')], ['LEGO', look('#ff3b3f', '#e3000b', '#ffffff', '#ffe34d', '#ffd500', '#ffd500', '#ffc400')], ['Nubank', look('#a63bea', '#820ad1', '#ffffff', '#ffffff', '#f6e6ff', '#ecd0ff', '#ffffff')], ['IKEA', look('#1f7cc9', '#0058a3', '#ffffff', '#ffe84d', '#ffdb00', '#ffdb00', '#ffc800')], ['McDonald’s', look('#f04a3c', '#da291c', '#ffffff', '#ffd75e', '#ffc72c', '#ffc72c', '#ffb600')]];
let brand = 0, heap = 1; LOOKS[BRAND] = BRANDS[0][1];
const says = [...document.querySelectorAll('.say')], paint = [$('now'), $('next')], canvas = $('rope'), who = $('who'), keyEl = $('key'), name = () => who.value.trim();
const film = { w: 0, h: 0, x: 0, y: 0 }, video = $('video'), box = $('show'), play = $('play');
const SHAPES = [logo, key, () => sign(name() || (pt ? 'Olá' : 'Hello')), () => sign(BRANDS[brand][0]), () => mess(heap), wire, () => around(film.w, film.h, film.x, film.y, W > 700 ? 9 : 6), () => name() ? sign(name()) : logo()];
let line = null; try { line = rope(canvas); } catch (e) { console.warn(e); } if (!line) { canvas.remove(); html.classList.add('flat'); }

let W, H, room = 1, laid = [], first, swap = false, awake = 0; const wake = (ms = 1600) => { awake = Math.max(awake, performance.now() + ms); };
function size() { W = innerWidth; H = innerHeight; const wide = W > 700; room = Math.min(document.querySelector('section').offsetHeight, (html.scrollHeight - H) / END); /* The last scene always gets all the way there. */ film.w = Math.min(W * (wide ? .8 : .9), H * .62 * 16 / 9); film.h = film.w * 9 / 16; film.x = W / 2; film.y = H * (wide ? .42 : .37); box.style.cssText = `left:${film.x - film.w / 2}px;top:${film.y - film.h / 2}px;width:${film.w}px;height:${film.h}px;border-radius:${film.h * .1}px`; for (const e of document.querySelectorAll('.say')) e.style.visibility = ''; line?.size(W, H, { x: W / 2, y: H * (wide ? .39 : .38), w: wide ? Math.min(W * .62, H * 1.35) : W * .86, h: H * (wide ? .47 : .4) }); laid = []; first = line?.lay(dot()); wake(); }
const shape = i => laid[i] ??= line?.lay(SHAPES[i]()), change = i => { laid[i] = null; swap = true; wake(4000); };
const hue = c => `rgb(${c.map(v => Math.round(v * 255)).join(' ')})`, mixes = (a, b, k) => a.map((v, i) => mix(v, b[i], k)), wear = (e, l) => { if (e.look === l) return; e.look = l; e.style.setProperty('--light', hue(l.light)); e.style.setProperty('--deep', hue(l.deep)); };

// ---- it finishes your sentences
const LINES = pt ? [['Ele termina suas', ' frases.'], ['Ele sabe o que você', ' quer dizer.'], ['E nunca', ' atrapalha.']] : [['It finishes your', ' sentences.'], ['It knows what you', ' mean.'], ['And it never', ' gets in your way.']]; let at = 0, typing = 0, tabs = 0; $('ends').ariaLabel = LINES[0].join('');
$('typed').textContent = LINES[0][0]; $('grey').textContent = LINES[0][1];
function press() {
  line?.squeeze(5.5); keyEl.animate?.([{ transform: 'translate(-50%, -50%) scale(.84)' }, { transform: 'translate(-50%, -50%) scale(1)' }], { duration: 420, easing: 'cubic-bezier(.2, 1.9, .4, 1)' }); pluck(.25); wake(3000); if (typing) return; tabs++; typing = 1; $('typed').textContent = LINES[at].join(''); $('grey').textContent = ''; at = (at + 1) % LINES.length;
  setTimeout(() => { const [a, b] = LINES[at]; let n = 0; const go = setInterval(() => { $('typed').textContent = a.slice(0, ++n); if (n < a.length) return; clearInterval(go); setTimeout(() => { $('grey').textContent = b; typing = 0; }, 260); }, still.matches ? 1 : 34); $('typed').textContent = '\u200b'; }, 1250);
}
keyEl.addEventListener('click', press); if (touch) keyEl.textContent = 'tap'; keyEl.style.transform = 'translate(-50%, -50%)';

// ---- names
who.placeholder = who.ariaLabel = say('Your name'); who.addEventListener('input', () => { change(NAME); laid[END] = null; $('last').textContent = name() ? say('Write something, {}.').replace('{}', () => name()) : say('Write something.'); }); who.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === 'Escape') who.blur(); });
let pour = null, touched = false; const brandNow = () => { $('brand').textContent = say('Write {}.').replace('{}', () => BRANDS[brand][0]); }; brandNow();
function another(x, y) { const from = LOOKS[BRAND]; brand = (brand + 1) % BRANDS.length; LOOKS[BRAND] = BRANDS[brand][1]; pour = { from, x, y, t: 0 }; brandNow(); change(BRAND); }

// ---- the film
if (pt) { video.src = '/something/filme.mp4'; video.poster = '/something/poster-pt.webp'; }
// The downloads show up on their own once there is something to download.
const OUT = 'https://github.com/dotmoonAI/something/releases/latest/download/';
fetch('https://api.github.com/repos/dotmoonAI/something/releases/latest').then(r => r.ok ? r.json() : null).then(out => {
  const there = new Set(out?.assets?.map(a => a.name)), phone = /Android/.test(navigator.userAgent), ways = [['Windows', 'Something.exe'], ['Android', 'Something.apk']].filter(w => there.has(w[1])); if (phone) ways.reverse(); if (!ways.length) return;
  $('get').append(...ways.map(([on, file]) => { const a = document.createElement('a'); a.href = OUT + file; a.textContent = on; a.translate = false; return a; })); $('get').hidden = false;
}).catch(() => {});
const watch = () => { if (video.paused) video.play().catch(() => {}); else video.pause(); }; play.addEventListener('click', watch); video.addEventListener('playing', () => box.classList.add('on')); video.addEventListener('pause', () => box.classList.remove('on')); video.addEventListener('ended', () => { box.classList.remove('on'); video.load(); });
$('to').addEventListener('click', e => { e.preventDefault(); scrollTo({ top: FILM * room, behavior: still.matches ? 'instant' : 'smooth' }); });

// ---- the line is an instrument
let sound = null; function pluck(where, loud = .5) { if (!sound) return; const t = sound.currentTime, note = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21][Math.round(clamp(where) * 9)], hz = 174.6 * 2 ** (note / 12), out = sound.createGain(); out.connect(sound.destination); out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(.12 * loud, t + .006); out.gain.exponentialRampToValueAtTime(.0004, t + 1.1); for (const [k, v] of [[1, 1], [2, .35], [3, .12]]) { const o = sound.createOscillator(), g = sound.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(hz * k * 1.03, t); o.frequency.exponentialRampToValueAtTime(hz * k, t + .05); g.gain.value = v; o.connect(g).connect(out); o.start(t); o.stop(t + 1.2); } }

// ---- hands
const mouse = { x: 0, y: 0, sx: 0, sy: 0 }; let here = HERO, down = null, last = null;
function tapped(x, y) { touched = true; if (here === TYPE) press(); else if (here === BRAND) { another(x, y); pluck(.5); } else if (here === MESS) { heap++; change(MESS); line?.push(x, y, 900); pluck(Math.random()); } else if (here === WIRE) send(); else if (here === FILM && Math.abs(x - film.x) < film.w / 2 && Math.abs(y - film.y) < film.h / 2) watch(); else { line?.push(x, y, 1100); pluck(clamp(x / W)); } }
function send() { if (!line || line.swallowing) return; wake(4000); line.swallow(1.5, () => { const p = line.where(290); line.push(p.x, p.y + 60, 700); pluck(.9, .3); }); }
canvas.addEventListener('pointerdown', e => { if (e.button) return; try { sound ??= new AudioContext(); if (sound.state === 'suspended') sound.resume(); } catch { /* No sound, then. */ } who.blur(); wake(); const x = e.clientX, y = e.clientY, on = line.touches(x, y); down = { x, y, t: e.timeStamp, on, far: 0 }; if (!on) return; if (e.pointerType === 'mouse') canvas.setPointerCapture(e.pointerId); canvas.classList.add('held'); line.grab(x, y); });
canvas.addEventListener('pointermove', e => { const x = e.clientX, y = e.clientY; wake(); if (down) { down.far = Math.max(down.far, Math.hypot(x - down.x, y - down.y)); if (down.on) line.pull(x, y); } else if (e.pointerType === 'mouse') { if (last) { const dt = Math.max(4, e.timeStamp - last.t) / 1000; line.brush(x, y, (x - last.x) / dt, (y - last.y) / dt); } const on = line.touches(x, y); canvas.classList.toggle('can', on); canvas.classList.toggle('tap', !on && ([TYPE, BRAND, MESS, WIRE].includes(here) && y < H * .68 || here === FILM && Math.abs(x - film.x) < film.w / 2 && Math.abs(y - film.y) < film.h / 2)); } last = { x, y, t: e.timeStamp }; });
function free(e) { if (!down) return; const { far, on, t, x, y } = down, pulled = line.stretch; down = null; line.let(); canvas.classList.remove('held'); wake(3500); if (e.type === 'pointerup' && far < 8 && e.timeStamp - t < 450) tapped(x, y); else if (on && pulled > 24) pluck(clamp(x / W), clamp(pulled / 260, .25, 1)); }
canvas.addEventListener('pointerup', free); canvas.addEventListener('pointercancel', free);
addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; mouse.x = e.clientX / W * 2 - 1; mouse.y = e.clientY / H * 2 - 1; wake(900); }, { passive: true });
addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey) return; const loose = document.activeElement === document.body; if (e.key === 'Tab' && !e.shiftKey && here === TYPE && loose && tabs < LINES.length) { e.preventDefault(); press(); } else if (here === NAME && loose && e.key.length === 1 && e.key !== ' ') who.focus({ preventScroll: true }); });

// ---- and everything moves
let before = 0, born = still.matches ? 1 : 0, tint = null, wait = 0, ink = '', theme = '';
function show(e, o, y) { const seen = o > .004; e.style.visibility = seen ? 'visible' : 'hidden'; if (seen) { e.style.opacity = o; if (e.classList.contains('say')) e.style.transform = `translateY(${y.toFixed(1)}px)`; } }
function frame(ms) {
  requestAnimationFrame(frame); const step = Math.min(.034, (ms - before) / 1000 || .016); before = ms; const p = clamp(scrollY / room, 0, END), i = Math.min(END - 1, Math.floor(p)), raw = clamp((p - i - .24) / .56), k = smooth(raw); if (born < 1) { born = Math.min(1, born + step / 1.5); wake(); }
  here = k < .5 ? i : i + 1; if (k > 0 && k < 1) wake(); const settled = k <= 0 ? i : k >= 1 ? i + 1 : -1; wait += step; if (settled === WIRE && wait > 3.6 && !document.hidden) { wait = 0; send(); } if (settled === BRAND && !touched && wait > 3.4 && !still.matches) { wait = 0; another(W / 2, H * .4); } if (settled < 0) wait = 1.6;
  if (ms > awake && !pour) return; mouse.sx += (mouse.x - mouse.sx) * Math.min(1, step * 5); mouse.sy += (mouse.y - mouse.sy) * Math.min(1, step * 5);
  // the room
  const a = LOOKS[i], b = LOOKS[i + 1], reach = (x, y) => Math.hypot(Math.max(x, W - x), Math.max(y, H - y)); if (pour && settled !== BRAND) pour = null;
  if (pour) { pour.t = Math.min(1, pour.t + step / .75); wear(paint[0], pour.from); wear(paint[1], LOOKS[BRAND]); paint[1].style.clipPath = `circle(${(smooth(pour.t) * reach(pour.x, pour.y)).toFixed(1)}px at ${pour.x}px ${pour.y}px)`; if (pour.t === 1) { pour = null; wake(300); } }
  else { wear(paint[0], k >= 1 ? b : a); wear(paint[1], b); const f = smooth(clamp((raw - .08) / .84)), tip = line?.where(319) ?? { x: W / 2, y: H * .4 }; paint[1].style.clipPath = k >= 1 || f <= 0 ? 'circle(0 at 50% 50%)' : `circle(${(f * reach(tip.x, tip.y)).toFixed(1)}px at ${tip.x.toFixed(1)}px ${tip.y.toFixed(1)}px)`; }
  // the words
  says.forEach((e, j) => { const o = j === i ? 1 - clamp(raw / .3) : j === i + 1 ? clamp((raw - .5) / .34) : 0; show(e, smooth(o) * (j ? 1 : clamp((born - .55) / .45)), (1 - o) * (j === i ? -26 : 34)); e.style.setProperty('--ink', LOOKS[j].ink); });
  const kNow = i === TYPE ? 1 - clamp(raw / .22) : i + 1 === TYPE ? clamp((raw - .8) / .2) : 0, fNow = i === FILM ? 1 - clamp(raw / .16) : i + 1 === FILM ? clamp((raw - .86) / .14) : 0, wNow = i === NAME ? 1 - clamp(raw / .3) : i + 1 === NAME ? clamp((raw - .5) / .34) : 0; show(box, fNow, 0); if (fNow < .5 && !video.paused) video.pause(); show(keyEl, kNow, 0); show(who, wNow, 0); keyEl.style.setProperty('--ink', LOOKS[TYPE].ink); who.style.setProperty('--ink', LOOKS[NAME].ink);
  const now = LOOKS[raw > .62 ? i + 1 : i]; if (ink !== now.ink) html.style.setProperty('--ink', ink = now.ink); const bar = hue(now.light); if (theme !== bar) document.querySelector('meta[name=theme-color]').content = theme = bar;
  // the line
  if (!line) return; const A = born < 1 ? first : shape(i), B = born < 1 ? shape(i) : k > 0 ? shape(i + 1) : A; line.between(A, B, born < 1 ? smooth(clamp((born - .12) / .88)) : k, swap); swap = false;
  const want = a.line.map((c, n) => mixes(born < 1 ? mixes(a.line[1], c, smooth(born)) : c, b.line[n], k)), air = mixes(a.deep, b.deep, k); tint = tint && !still.matches && settled === BRAND ? tint.map((c, n) => mixes(c, want[n], Math.min(1, step * 9))) : want;
  if (line.draw(step, [mouse.sx * .8 - .4, .95 - mouse.sy * .45, .85], tint, air, still.matches, [mouse.sx * .22, mouse.sy * .18]) > 6) wake(120);
}
size(); addEventListener('resize', size); addEventListener('scroll', () => wake(), { passive: true }); addEventListener('focus', () => wake()); document.addEventListener('visibilitychange', () => wake()); document.fonts.ready.then(() => requestAnimationFrame(frame));

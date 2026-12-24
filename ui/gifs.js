// Ctrl G: GIFs from KLIPY. They are shown right from there, in the order they come.
import { say, sentence } from './say.js';

const cache = new Map(), size = (one, big) => { const f = one.file ?? {}; for (const s of big ? ['md', 'hd', 'sm'] : ['sm', 'xs', 'md', 'hd']) for (const kind of ['gif', 'webp']) if (f[s]?.[kind]?.url) return f[s][kind]; };
export function gifs({ box, invoke, take, oops, end }) {
  const ask = document.createElement('input'), all = document.createElement('div'), low = document.createElement('p'); ask.id = 'ask'; ask.placeholder = say('Search KLIPY'); ask.spellcheck = false; all.id = 'gifs'; low.className = 'low'; let list = [], at = 0, turn = 0, timer, page = 1, more = false, loading = false, tall = [];
  const touch = matchMedia('(hover: none)').matches; low.append(touch ? say('Press one for the line. Hold it to stick it anywhere.') : sentence('{Enter} puts it in the line, {Shift Enter} sticks it anywhere, {Ctrl Enter} makes it the wallpaper.', k => Object.assign(document.createElement('kbd'), { textContent: k })), document.createElement('br'), 'Powered by KLIPY');
  const paint = () => { list.forEach((o, i) => o.el.classList.toggle('on', i === at)); }, cols = () => innerWidth < 700 ? 2 : innerWidth < 1100 ? 3 : 4;
  const add = found => { for (const one of found) { const pic = size(one); if (!pic) continue; if (!tall.length) tall = Array(cols()).fill(0); const n = tall.length, c = tall.indexOf(Math.min(...tall)), b = document.createElement('button'), img = new Image(), ratio = (pic.height || 1) / (pic.width || 1), i = list.length; img.src = pic.url; img.alt = one.title ?? ''; img.draggable = false; b.append(img); b.style.cssText = `left:${c / n * 100}%;width:calc(${100 / n}% - 14px);aspect-ratio:${1 / ratio};top:calc((100cqw / ${n} - 14px) * ${tall[c]} + ${14 * (list.filter(o => o.c === c).length)}px);--i:${i % 24}`; if (one.blur_preview?.startsWith('data:image/')) b.style.backgroundImage = `url(${one.blur_preview})`; b.onclick = e => pick(i, e); if (touch) b.oncontextmenu = e => { e.preventDefault(); pick(i, { shiftKey: true }); }; b.onpointerenter = () => { at = i; paint(); }; tall[c] += ratio; list.push({ el: b, one, c }); all.append(b); }
    const c = tall.indexOf(Math.max(0, ...tall)); all.style.height = `calc((100cqw / ${tall.length || 1} - 14px) * ${tall[c] ?? 0} + ${14 * list.filter(o => o.c === c).length}px)`; };
  const pick = (i, e) => { const o = list[i], pic = o && size(o.one, true); if (pic) take(pic.url, o.one.title ?? '', e.ctrlKey || e.metaKey ? 'wall' : e.shiftKey ? 'stick' : 'line', o.el.getBoundingClientRect()); };
  async function look(next) {
    const text = ask.value.trim().toLowerCase(); if (!next) { page = 1; turn++; } const mine = turn, key = `${text}|${page}`; loading = true;
    try { let got = cache.get(key); if (!got) { got = (await invoke('gifs', { text, page, place: navigator.language.split('-')[1]?.toLowerCase() ?? 'us' }))?.data ?? {}; cache.set(key, got); } if (mine !== turn) return; if (!next) { list = []; tall = []; at = 0; all.replaceChildren(); over.scrollTop = 0; } add(got.data ?? []); more = !!got.has_next; if (!list.length) all.textContent = say('Nothing like that.'); paint(); } catch (e) { if (mine === turn) oops(e); more = false; } finally { loading = false; }
  }
  const over = box, scroll = () => { if (more && !loading && over.scrollTop + innerHeight > over.scrollHeight - 700) { page++; look(true); } }; over.addEventListener('scroll', scroll); end(() => { clearTimeout(timer); turn++; over.removeEventListener('scroll', scroll); });
  // Waits until you stop writing: there are only so many searches in an hour.
  ask.oninput = () => { clearTimeout(timer); timer = setTimeout(look, 650); };
  ask.onkeydown = e => {
    if (e.key === 'Enter') { e.preventDefault(); return pick(at, e); } if (!e.key.startsWith('Arrow') || !list.length) return; const me = list[at].el.getBoundingClientRect(), side = /Left|Right/.test(e.key), sign = /Left|Up/.test(e.key) ? -1 : 1; if (side && ask.value && ask.selectionStart !== ask.value.length) return; e.preventDefault(); let best = -1, near = 1e9;
    list.forEach((o, i) => { if (i === at) return; const r = o.el.getBoundingClientRect(), dx = r.left - me.left, dy = r.top + r.height / 2 - me.top - me.height / 2, go = side ? dx * sign : dy * sign, off = Math.abs(side ? dy : dx); if (go < 8) return; const d = go + off * 2.5; if (d < near) { near = d; best = i; } }); if (best >= 0) { at = best; paint(); list[at].el.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
  };
  box.append(ask, all, low); if (!touch) ask.focus(); look();
}

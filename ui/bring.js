// Notes that go from here to your phone, or from the phone to here. One line joins the two, and it is only straight once they know each other.
import { COLORS } from './note.js';
import { DRAWN } from './far.js';
import { each, still, tween } from './spring.js';
import { svg } from './squiggle.js';
import { say } from './say.js';

const phone = !!window.PHONE, SIGNS = [...['me', 'pile', 'days', 'photo', 'dotmoon', 'you', 'gif'].map(n => DRAWN[n]), ['M32 54C6 36 8 14 22 13Q30 13 32 22Q34 13 42 13C56 14 58 36 32 54Z'], ['M32 8L39 25L57 26L43 38L48 56L32 46L16 56L21 38L7 26L25 25Z'], ['M36 7L15 36H31L27 57L49 26H33Z']], NAMES = ['me', 'paper', 'lines', 'picture', 'moon', 'person', 'smile', 'heart', 'star', 'lightning'];
/** One of 60: what is drawn, and in which color. Both sides draw the same for the same number. */
export const seen = n => ({ i: Math.floor(n / 6) % 10, color: COLORS[1 + n % 6][2] });
function sign(paths, color, wait = 0, me = false) { const s = svg('svg', { viewBox: '0 0 64 64' }), g = svg('g', { stroke: color, ...(me && { transform: 'translate(2 17) scale(.32)', 'stroke-width': 17 }) }, s), all = paths.map(d => svg('path', { d, pathLength: 1 }, g)); tween(700, k => { for (const p of all) p.setAttribute('stroke-dasharray', k >= 1 ? 'none' : `${k} 2`); }, { wait }); return s; }

export function bringer({ invoke, listen, tell, oops, show, shut, word, sentence, enter, make, settle, now, find, visit }) {
  let state = { known: false, near: false, see: null, said: false }, open = null, many = 0, late; const take = s => { if ((s.n ?? 0) >= (state.n ?? 0)) state = { ...state, ...s }; }, ask = (what, more = {}) => invoke('bring', { what, file: null, on: null, name: null, ...more });
  const other = (a, b) => phone ? b : a;
  /** The note leaves over the top of the page, and there it is again: it was a copy. */
  async function fly() { const s = now.sheet(); if (!s || still.matches) return; await s.in.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(3%) scale(.97)', opacity: 1, offset: .22 }, { transform: 'translateY(-70%) scale(.6)', opacity: 0 }], { duration: 520, easing: 'cubic-bezier(.5, 0, .7, .3)' }).finished; s.in.animate([{ opacity: 0, transform: 'scale(.985)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'ease-out' }); }
  async function note() { const n = now.note(); if (!n || n.empty) return; try { await settle(); if (!n.file) return; await ask('note', { file: n.file }); many = 1; fly(); } catch (e) { oops(e); } }
  async function all() { try { await settle(); many = await ask('all'); tell('On their way.'); } catch (e) { oops(e); } }
  /** Where the two meet. */
  function page() {
    const box = show('bring'), top = make('div'), text = enter(make('p'), 2), low = enter(make('p', 'low'), 4); top.id = 'two'; let was = '';
    box.append(top, text, low);
    const wire = svg('svg', { viewBox: '0 0 200 64', class: 'wire' }), line = svg('path', {}, wire); let calm = state.near ? 1 : 0;
    const stop = each(t => { const want = state.near ? 1 : state.see ? .75 : 0; calm += (want - calm) * .06; const a = 15 * (1 - calm); let d = ''; for (let x = 0; x <= 200; x += 5) { const edge = Math.sin(x / 200 * Math.PI); d += `${x ? 'L' : 'M'}${x} ${(32 + Math.sin(x * .09 - t * .004) * a * edge + Math.sin(x * .043 + t * .0027) * a * .5 * edge).toFixed(2)}`; } line.setAttribute('d', d); if (still.matches) return false; });
    top.append(sign(DRAWN[phone ? 'phone' : 'computer'], '#fff'), wire, sign(DRAWN[phone ? 'computer' : 'phone'], '#fff', 260));
    const yes = on => async () => { try { take(await ask('same', { on })); paint(); } catch (e) { oops(e); } };
    function paint() {
      const is = state.near ? 'near' : state.see ? state.said ? 'said' : 'see' : state.known ? 'away' : 'none', key = is + (state.see ?? '') + (state.address ?? ''); if (key === was) return; was = key; box.dataset.is = is; box.querySelector('#three')?.remove(); low.replaceChildren(); text.classList.remove('in'); void text.offsetWidth; text.classList.add('in');
      if (state.see) { const three = make('div'); three.id = 'three'; state.see.forEach((n, k) => { const { i, color } = seen(n), s = sign(SIGNS[i], color, k * 160, !i); s.setAttribute('role', 'img'); s.setAttribute('aria-label', say(NAMES[i])); three.append(s); }); top.after(three); }
      if (is === 'near') { text.replaceChildren(sentence('Bring {this} over, or {all}.', k => k === 'this' ? now.note()?.empty === false ? word('this note', async () => { shut(); await note(); }) : say('any note') : word('all of them', () => { shut(); all(); }))); low.append(say(other('What you bring from the phone lands here by itself.', 'What you bring from the computer lands here by itself.')), ' ', forget()); }
      else if (is === 'see') text.replaceChildren(sentence(other('Does your phone show these three too? {yes} or {no}.', 'Does your computer show these three too? {yes} or {no}.'), k => word(k === 'yes' ? 'Yes' : 'No', yes(k === 'yes'))));
      else if (is === 'said') text.textContent = say(other('Now say yes on your phone.', 'Now say yes on your computer.'));
      else { text.textContent = say(is === 'away' ? other('Open Something on your phone and it’s here.', 'Open Something on your computer and it’s here.') : other('Open this same page on your phone.', 'Open this same page on your computer.')); low.append(say('Both on the same Wi-Fi, or joined by a cable.'), ' '); if (phone) { if (state.address) low.append(sentence('This phone is at {where}.', () => make('b', '', state.address))); } else low.append(where()); if (is === 'away') low.append(' ', forget()); }
    }
    const forget = () => word('Forget each other', async () => { try { take(await ask('forget')); await ask('meet', { on: true }); paint(); } catch (e) { oops(e); } });
    /** When it can't be found by itself: its address or its name. */
    function where() { const i = make('input'); i.id = 'where'; i.placeholder = say('Or type its address or name'); i.spellcheck = false; i.autocomplete = 'off'; i.value = state.name ?? ''; i.onkeydown = async e => { e.stopPropagation(); if (e.key === 'Escape') return shut(); if (e.key !== 'Enter') return; try { take(await ask('meet', { on: true, name: i.value })); i.blur(); tell('Looking there.'); } catch (x) { oops(x); } }; return i; }
    open = { paint }; ask('meet', { on: !state.near && !state.known }).then(s => { take(s); if (!s.known) ask('meet', { on: true }); paint(); }, oops); paint();
    now.end(() => { stop?.(); open = null; ask('meet', { on: false }).catch(() => {}); });
  }
  listen('bring', ({ payload: p }) => {
    if (p.do === 'line') { const had = state.near; take(p); open?.paint(); if (state.near && !had && open) tell(other('Your phone is here.', 'Your computer is here.')); return; }
    if (p.do === 'there') { if (--many <= 0) { many = 0; clearTimeout(late); tell(p.how === 'beside' ? 'It’s there, next to a newer one.' : other('It’s on your phone.', 'It’s on your computer.')); } return; }
    if (p.do === 'missed') { many = 0; return oops(p.why); }
    if (p.do === 'came') { clearTimeout(late); const go = async () => { for (let i = 0; i < 30; i++) { const n = find(p.file); if (n) { shut(); return visit(n); } await new Promise(r => setTimeout(r, 100)); } }; late = setTimeout(() => p.all ? tell('Your notes came over.') : tell(p.how === 'beside' ? 'It came, next to a newer one.' : other('From your phone.', 'From your computer.'), p.file.replace(/\.md$/, ''), go), p.all ? 500 : 120); }
  });
  ask('state').then(s => { if (s) take(s); }, () => {});
  return { page, note: () => state.near ? note() : page(), get near() { return state.near; }, get known() { return state.known; } };
}

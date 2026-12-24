// Uses Something on an emulator the way a person would: a real finger, a real keyboard, real notes.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { availableParallelism } from 'node:os';
import { computer } from '../../tests/other.mjs';
const adb = (...a) => execFileSync('adb', a, { maxBuffer: 1 << 26, timeout: 120_000 }), sh = line => String(adb('shell', line)).trim(), wait = ms => new Promise(r => setTimeout(r, ms));
const APP = 'com.dotmoon.something'; mkdirSync('pictures', { recursive: true });
let n = 0, bad = 0;
const picture = name => writeFileSync(`pictures/${String(++n).padStart(2, '0')}-${name}.png`, adb('exec-out', 'screencap', '-p'));
const check = (name, good, more = '') => { console.log(good ? '  ok  ' : ' BAD  ', name, good ? '' : more); if (!good) bad++; };
async function until(what, ask, ms = 25_000) { const end = Date.now() + ms; let last; while (Date.now() < end) { try { if ((last = await ask())) return last; } catch (e) { last = e.message; } await wait(120); } throw new Error(`never happened: ${what} (${JSON.stringify(last)})`); }
const step = async (name, go) => { try { await go(); check(name, true); } catch (e) { check(name, false, e.message); try { picture('bad-' + name.replace(/\W+/g, '-')); } catch {} } };
const is = (a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${JSON.stringify(a)} is not ${JSON.stringify(b)}`); };

// ---- the server: who you are, the grey words, and GIFs
const seen = { wishes: [], searches: [] }, GIF = Buffer.from('R0lGODlhAQABAPAAAP9NjQAAACH5BAAAAAAALAAAAAABAAEAAAICRAEAOw==', 'base64');
createServer((ask, answer) => { const url = new URL(ask.url, 'http://x'); let body = ''; ask.on('data', d => body += d).on('end', () => {
  const json = what => { answer.writeHead(200, { 'content-type': 'application/json' }); answer.end(JSON.stringify(what)); };
  if (url.pathname === '/auth/v1/authorize') { seen.authorize = ask.url; answer.writeHead(302, { location: `${url.searchParams.get('redirect_to')}?code=abc` }); return answer.end(); }
  if (url.pathname === '/functions/v1/notes') { const wish = JSON.parse(body); seen.wishes.push(wish); return json(wish.learn != null ? { about: ['Leo has the projector'] } : { text: wish.before.trimEnd().endsWith('bring') ? 'the projector' : '' }); }
  if (/\/gifs\/(search|trending)$/.test(url.pathname)) { seen.searches.push(url.pathname + url.search); return json({ result: true, data: { data: Array.from({ length: 12 }, (_, i) => ({ title: 'popcorn', file: { sm: { gif: { url: 'https://static.klipy.com/none.gif', width: 200, height: 100 + i * 9 } } } })) } }); }
  if (url.pathname === '/auth/v1/token') seen.token = true;
  json({ access_token: 'a', refresh_token: 'r', user: { user_metadata: { full_name: 'Sam Example' } } });
}); }).listen(8123, '0.0.0.0');

/** Looks inside the page, which only the test build allows. */
async function inside(code) {
  adb('forward', 'tcp:9333', `localabstract:webview_devtools_remote_${sh(`pidof ${APP}`)}`);
  const page = (await (await fetch('http://127.0.0.1:9333/json')).json()).find(p => p.url.includes('index.html')); if (!page) throw new Error('no page');
  const socket = new WebSocket(page.webSocketDebuggerUrl);
  try {
    await new Promise((r, no) => { setTimeout(no, 5000, new Error('the page doesn’t answer')); socket.onopen = r; socket.onerror = () => no(new Error('the page is gone')); });
    const { result } = await new Promise((r, no) => { setTimeout(no, 5000, new Error('no answer')); socket.onmessage = m => r(JSON.parse(m.data)); socket.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: `(async()=>{${code}\n})()`, awaitPromise: true, returnByValue: true } })); });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description); return result.result.value;
  } finally { socket.close(); }
}
const [W] = sh('wm size').match(/(\d+)x(\d+)\s*$/).slice(1).map(Number);
let scale = 0; const px = async ([x, y]) => { scale ||= W / await inside('return innerWidth'); return `${Math.round(x * scale)} ${Math.round(y * scale)}`; };
const tap = async at => sh(`input tap ${await px(at)}`), swipe = async (a, b, ms) => sh(`input swipe ${await px(a)} ${await px(b)} ${ms}`), back = () => sh('input keyevent 4');
/** The middle of something, once it stands still. `find` is code that gives an element. */
const spot = async find => { let was; return until(find, async () => { const now = await inside(`const e = ${find}; if (!e?.getClientRects().length) return null; const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2].map(Math.round)`), same = now && String(now) === String(was); was = now; return same && now; }); };
/** Where the text ends and where the cursor stands, in the page's own pixels. */
const caret = () => inside(`const s = app.D.sheet(app.D.now), e = s.el.getBoundingClientRect(), c = s.line.getBoundingClientRect(), r = s.rect(s.body), b = s.body.getBoundingClientRect(), v = visualViewport; return { text: [r.x, r.y].map(Math.round), cursor: [c.x, c.y + c.height / 2].map(Math.round), sheet: [e.x, e.y, e.width, e.height].map(Math.round), body: [b.x, b.y, b.width].map(Math.round), at: s.at, move: s.move.at, svg: JSON.stringify(s.line.getScreenCTM()), view: [innerWidth, innerHeight, v.width, v.height, v.scale, v.offsetTop, devicePixelRatio], said: s.body.textContent, engine: navigator.userAgent.match(/Chrome\\/(\\d+)/)?.[1] }`);
const word = text => spot(`[...document.querySelectorAll('#over .word, #toast button')].find(w => w.textContent === ${JSON.stringify(text)})`);
const pick = async id => { await tap(await spot(`document.getElementById('hand')`)); await wait(500); await tap(await spot(`document.querySelector('#menu [data-id=${id}]')`)); };
const now = () => inside('const n = app.D.now; return { title: n.title, text: n.text, file: n.file }'), toast = () => inside(`const t = document.getElementById('toast'); return t.classList.contains('on') ? t.textContent : ''`), mode = () => inside('return app.D.mode');
const front = () => sh('dumpsys activity activities | grep topResumedActivity'), keyboard = () => /mInputShown=true/.test(sh('dumpsys input_method | grep mInputShown')), ours = () => /something/.test(front());
const type = text => sh(`input text '${text.replaceAll(' ', '%s')}'`), files = () => sh(`run-as ${APP} ls files/notes`).split('\n').map(f => f.trim()).filter(f => f.endsWith('.md')).sort(), text = f => String(adb('exec-out', `run-as ${APP} cat 'files/notes/${f}'`));
const open = () => sh(`am start -n ${APP}/.MainActivity`);

try {
  sh('settings put secure show_ime_with_hard_keyboard 1'); open();
  await step('it asks who you are, and the browser says it', async () => {
    await until('the door', () => word('Google'), 60_000); await wait(1500); picture('door'); await tap(await word('GitHub')); await until('the browser opens', () => seen.authorize, 60_000);
    // Chrome painting on two cores takes the whole emulator down, so there it only gets to ask. With four it does everything.
    if (availableParallelism() < 4) { sh('am force-stop com.android.chrome'); console.log('       (a small machine: Chrome was closed after it asked)'); } else { await wait(4000); picture('browser'); }
    if (!seen.token) { console.log('       (this emulator’s browser didn’t follow, so the test does it)'); adb('forward', 'tcp:53682', 'tcp:53682'); const page = await (await fetch('http://127.0.0.1:8123' + seen.authorize)).text(); is(page.includes('something://back'), true); }
    await until('signed in', () => seen.token); await wait(2500); if (!ours()) open(); await until('an empty page', () => inside(`return app.D.notes.length === 1 && document.getElementById('over').hidden`), 20_000); await wait(900); picture('empty');
  });
  await step('writing, with the keyboard in the way', async () => {
    if (!keyboard()) await tap(await spot('app.D.sheet(app.D.now).name')); await until('the keyboard', keyboard); await inside(`window.letters = []; addEventListener('keydown', e => letters.push(e.key), true); addEventListener('beforeinput', e => letters.push('+' + (e.data ?? e.inputType)), true)`); type('Movie night'); sh('input keyevent 66'); type('Popcorn first.'); await until('the file', () => files().includes('Movie night.md') && text('Movie night.md').includes('Popcorn first.')).catch(async e => { console.log('what reached the page: ' + JSON.stringify(await inside('return letters.join(" ")'))); console.log(sh('logcat -d | grep -iE "InputDispatcher|stale|dropp|not responding" | tail -12')); throw e; });
    is((await now()).text, 'Popcorn first.'); await wait(400); picture('writing'); is(await inside(`const c = app.D.sheet(app.D.now).line.getBoundingClientRect(); return c.bottom <= innerHeight && document.getElementById('hand').getBoundingClientRect().bottom <= innerHeight`), true);
  });
  await step('the cursor stands where the text ends', async () => { let c; await until('there', async () => { c = await caret(); return Math.abs(c.cursor[0] - c.text[0]) < 12 && Math.abs(c.cursor[1] - c.text[1]) < 8; }, 6000).catch(e => { console.log(JSON.stringify(c)); console.log(sh('logcat -d | grep -iE "InputDispatcher|stale|dropp|not responding" | tail -12')); throw e; }); });
  await step('grey words, taken with a finger', async () => { type(' Leo will bring '); await until('grey words', () => inside(`return document.getElementById('grey')?.textContent.includes('projector')`), 15_000); picture('grey'); await tap(await spot(`document.getElementById('grey')`)); await until('taken', async () => (await now()).text.endsWith('the projector')); });
  await step('a company wears its colors', async () => { type('. DotMoon and Spotify '); await until('two logos', () => inside(`return app.D.sheet(app.D.now).body.querySelectorAll('.logo').length === 2`)); await wait(400); picture('companies'); type('ok'); await until('it goes on', async () => (await now()).text.endsWith('DotMoon and Spotify ok')); });
  await step('back closes the keyboard, not the note', async () => { back(); await until('no keyboard', () => !keyboard()); await wait(500); is(ours(), true); is((await now()).title, 'Movie night'); });
  await step('a new note from the thumb', async () => { await pick('note'); await until('an empty one', async () => (await now()).title === ''); await until('the keyboard', keyboard); type('Groceries'); sh('input keyevent 66'); type('Milk and eggs'); await until('both', () => files().length === 2); back(); await until('no keyboard', () => !keyboard()); });
  await step('the side comes with a swipe', async () => { await wait(500); await swipe([130, 520], [320, 525], 260); await until('it is open', () => inside(`return document.getElementById('side').classList.contains('open')`)); await wait(700); picture('side'); back(); await until('shut', () => inside(`return !document.getElementById('side').classList.contains('open')`)); });
  await step('the pile, and one of them moves', async () => {
    await wait(400); await pick('pile'); await until('the pile', async () => await mode() === 'pile'); await wait(1300); picture('pile'); const a = await inside(`const r = app.D.sheet(app.D.visible()[0]).el.getBoundingClientRect(); return [r.x + r.width / 2, r.y + 60]`), at = k => px([a[0] - 40 * k, a[1] + 140 * k]);
    let moves = `input motionevent DOWN ${await px(a)}; sleep 0.6`; for (let i = 1; i <= 8; i++) moves += `; input motionevent MOVE ${await at(i / 8)}`; sh(moves); picture('lifted'); sh(`input motionevent UP ${await at(1)}`); await until('it stays there', () => inside('return app.D.notes.some(n => n.look.at)'));
  });
  await step('days', async () => { await wait(500); await pick('days'); await until('the days', async () => await mode() === 'days'); await wait(1200); picture('days'); await pick('pages'); await until('a page', async () => await mode() === 'pages'); });
  await step('draw with a finger', async () => { await wait(700); await pick('draw'); await wait(500); await swipe([110, 470], [300, 560], 500); await until('a line', () => inside('return app.D.now.look.ink?.length > 0')); picture('drawing'); await tap(await spot(`document.getElementById('hand')`)); await until('done', () => inside(`return !document.body.classList.contains('drawing')`)); });
  await step('find', async () => { await wait(400); await pick('find'); await until('the keyboard', keyboard); type('popcorn'); await wait(900); picture('find'); sh('input keyevent 66'); await until('the right one', async () => (await now()).title === 'Movie night'); if (keyboard()) { back(); await until('no keyboard', () => !keyboard()); } });
  await step('GIFs', async () => { await wait(500); await pick('gif'); await until('it asks for some', () => seen.searches.length > 0); await wait(900); picture('gifs'); if (keyboard()) back(); await wait(400); back(); await until('closed', () => inside(`return document.getElementById('over').hidden`)); });
  await step('it is all there after a restart', async () => { await inside('return app.settle()'); sh(`am force-stop ${APP}`); open(); await until('two notes', () => inside('return app.D.notes.length === 2 && !!app.D.now'), 30_000); is(files(), ['Groceries.md', 'Movie night.md']); await wait(900); });
  await step('another app gives it words', async () => { sh(`am start -n ${APP}/.MainActivity -a android.intent.action.SEND -t text/plain --es android.intent.extra.TEXT 'Bus at nine'`); await until('a note of it', () => files().some(f => text(f).includes('Bus at nine'))); await until('it is open', async () => (await now()).text.includes('Bus at nine')); });

  // A computer that finds this phone. It comes through the cable here, because an emulator has no Wi-Fi of its own.
  const friends = new Map(), me = 'a computer', call = how => { adb('forward', 'tcp:47654', 'tcp:47654'); return computer(47654, { me, friends, ...how }); }, at = () => inside(`return document.querySelector('#over [data-is]')?.dataset.is ?? document.querySelector('[data-is]')?.dataset.is`); let line;
  const settings = async () => { await wait(500); await pick('settings'); await wait(1300); picture('settings'); await tap(await spot(`document.querySelector('[data-part=computer]')`)); };
  await step('nobody comes in before you want it', async () => { const one = call(); await one.ready.then(() => { throw new Error('it let somebody in'); }, () => {}); });
  await step('they get to know each other', async () => {
    await settings(); await until('it looks for one', async () => await at() === 'none'); await wait(1200); picture('looking'); let say; line = call({ yes: () => new Promise(yes => { say = yes; }) }); line.ready.catch(() => {});
    await until('three signs', async () => await at() === 'see'); await wait(1300); picture('three'); await tap(await word('Yes')); await until('it waits', async () => await at() === 'said'); say(true); await until('they know each other', async () => await at() === 'near'); await wait(1300); picture('near');
  });
  await step('a note to the computer', async () => { back(); await until('closed', () => inside(`return document.getElementById('over').hidden`)); await inside(`return app.D.open(app.D.notes.find(n => n.title === 'Movie night'))`); await wait(700); await pick('computer'); await wait(250); picture('flies'); await until('it is there', () => line.caught.length === 1); is([line.caught[0].file, line.caught[0].text.includes('the projector')], ['Movie night.md', true]); await until('it says so', async () => (await toast()).startsWith('It’s on your computer.')); });
  await step('a note from the computer, with a picture', async () => { await wait(600); line.note(3, 'From my computer.md', 'Look ![](pictures/one.gif)\n\n<!-- something {"made":77} -->\n', { pictures: [['one.gif', GIF]] }); await until('on the phone', () => files().includes('From my computer.md')); await until('in the list', () => inside(`return app.D.notes.some(n => n.title === 'From my computer')`)); await until('it says so', async () => (await toast()).startsWith('From your computer.')); picture('came'); await inside(`return app.D.open(app.D.notes.find(n => n.title === 'From my computer'))`); await until('its picture', () => inside(`return [...document.querySelectorAll('img')].some(i => i.src.includes('pictures/') && i.naturalWidth > 0)`)); });
  await step('away and back, it knows the computer', async () => { sh('input keyevent 3'); await until('the line ends', () => line.closed); open(); await wait(1500); line = call({ meet: false, yes: () => { throw new Error('it asked again'); } }); await line.ready; line.end(); });
  await step('nothing crashed', async () => { const log = sh('logcat -d -b crash'); if (/something/.test(log)) throw new Error(log.slice(0, 1500)); });
} catch (e) { check('all of it', false, e.stack); try { picture('stopped'); } catch {} }
console.log(bad ? `${bad} went wrong` : 'All good'); process.exit(bad ? 1 : 0);

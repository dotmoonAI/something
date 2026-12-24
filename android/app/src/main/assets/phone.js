// How Android is asked for things. It runs before the page, which is the same one the computer shows.
{
  const facts = window.PHONE = JSON.parse(Native.facts()), look = document.documentElement;
  look.classList.add('phone'); for (const k of ['top', 'low', 'high']) look.style.setProperty(`--${k}`, facts[k] + 'px');
  const waiting = new Map(), ears = {}, early = []; let count = 0;
  window.phoneReply = (id, worked, value) => { const [done, fail] = waiting.get(id) ?? []; waiting.delete(id); worked ? done?.(value) : fail?.(value); };
  // What happens before the page listens waits for it.
  window.phoneEvent = (name, payload) => { if (ears[name]) ears[name].forEach(f => f({ payload })); else early.push([name, payload]); };
  const call = (name, args = {}) => new Promise((done, fail) => { waiting.set(++count, [done, fail]); Native.call(count, name, JSON.stringify(args)); });
  const text = bytes => new Promise((done, fail) => { const r = new FileReader(); r.onload = () => done(r.result.slice(r.result.indexOf(',') + 1)); r.onerror = fail; r.readAsDataURL(new Blob([bytes])); });
  // These only mean something on a computer.
  const nothing = new Set(['shown', 'reopen']);
  window.__TAURI__ = {
    core: { invoke: async (name, args, more) => nothing.has(name) ? null : name === 'keep' ? call('keep', { kind: more.headers.kind, data: await text(args) }) : call(name, args) },
    event: { listen: async (name, f) => { (ears[name] ??= []).push(f); for (const e of early.filter(e => e[0] === name)) { early.splice(early.indexOf(e), 1); f({ payload: e[1] }); } return () => { ears[name] = ears[name].filter(g => g !== f); }; } },
  };
}

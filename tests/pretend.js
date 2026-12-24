// Stands in for the computer, so the page can be looked at in any browser. Nothing is written anywhere.
const day = 864e5, now = Date.now(), look = (n, more = {}) => `\n\n<!-- something ${JSON.stringify({ made: now - n * day, ...more })} -->\n`;
const NOTES = [['Groceries', 'Milk, eggs, the bread with the seeds.', 0, 0], ['Beach trip', 'Leave at seven, before the traffic wakes up.', 1, 1], ['Movie night', 'Saturday at eight, my place. Everybody brings one snack and nobody picks a sad film.\n\nLeo has the projector, Ana is bringing the popcorn', 2, 2], ['Song ideas', 'Slow start. Then everything at once.', 3, 3], ['Gym plan', 'Legs. Yes, today. No, really.', 4, 4], ['Dad’s gift', 'He said “nothing”. So: headphones.', 9, 5]];
const q = new URLSearchParams(location.search), files = new Map(NOTES.map(([n, t, d, c]) => [`${n}.md`, t + look(d, { color: c })])); if (q.has('none')) files.clear(); for (let i = 0; i < +q.get('many'); i++) files.set(`Note ${i}.md`, `Number ${i}. ${'Some words to fill it up. '.repeat(i % 9)}` + look(i + 10, { color: i % 8 }));
const settings = JSON.parse(q.get('settings') ?? '{}'), kept = new Map(); window.asked = [];
const does = {
  start: () => ({ settings, portuguese: q.has('pt'), version: '0.1.0', account: q.has('out') ? null : 'Sam', notes: [...files].map(([file, text], i) => ({ file, text, time: now - i * 1000 })) }),
  save: ({ file, name, text }) => { const to = `${name || 'Note'}.md`; if (file && file !== to) files.delete(file); files.set(to, text); return { file: to }; }, throw: ({ file }) => { files.delete(file); }, set: ({ name, value }) => { settings[name] = value; }, news: () => ({ notes: [], gone: [] }), newest: () => null,
  keep: () => 'pictures/x.gif', sign_in: () => new Promise(r => setTimeout(() => r('Sam'), 900)),
};
window.files = files; window.__TAURI__ = { core: { invoke: async (name, args) => { window.asked.push([name, args]); return does[name]?.(args); } }, event: { listen: async (name, f) => { (window.heard ??= {})[name] = f; return () => {}; } } };

// The app on this page has no computer under it. This plays the computer: a few notes to try, and nothing is written anywhere.
const day = 864e5, look = (n, more) => `\n\n<!-- something ${JSON.stringify({ made: Date.now() - n * day, ...more })} -->\n`;
const NOTES = [
  ['Movie night', 'Saturday at eight, my place. Everybody brings one snack.\n\nLeo has the projector, Ana is bringing the popcorn', 0, 2, 'Noite de filme', 'Sábado às oito, lá em casa. Cada um leva um lanche.\n\nO Leo tem o projetor, a Ana leva a pipoca'],
  ['Beach', 'Leave at seven, before the traffic wakes up.', 1, 1, 'Praia', 'Sair às sete, antes do trânsito acordar.'], ['Groceries', 'Milk, eggs, the bread with the seeds.', 1, 0, 'Mercado', 'Leite, ovos, o pão com as sementes.'],
  ['Song ideas', 'Slow start. Then everything at once.', 3, 3, 'Ideias de música', 'Começa devagar. Depois tudo de uma vez.'], ['Dad’s gift', 'He said “nothing”. So: headphones.', 4, 5, 'Presente do pai', 'Ele disse “nada”. Então: fone de ouvido.'], ['Gym plan', 'Legs. Yes, today. No, really.', 8, 4, 'Treino', 'Perna. Sim, hoje. É sério.'],
];
/** What you told the page is something the app knows too. */
export const stand = about => { window.computer = heard => {
  const { pt, like } = about(), files = new Map(NOTES.map(n => [`${pt ? n[4] : n[0]}.md`, (pt ? n[5] : n[1]) + look(n[2], { color: n[3] })])), settings = { open: 'pile' }; let me = [...like ? [pt ? `Você gosta de ${like}` : `You like ${like}`] : [], pt ? 'O Leo tem o projetor' : 'Leo has the projector']; const no = () => { throw pt ? 'Isso funciona no app.' : 'That works in the app.'; };
  const does = {
    start: () => ({ settings, portuguese: pt, version: '0.1.0', gifs: false, me, account: 'you', notes: [...files].map(([file, text], i) => ({ file, text, time: Date.now() - i * 1000 })) }),
    save: ({ file, name, text }) => { const to = `${name || (pt ? 'Nota' : 'Note')}.md`; if (file && file !== to) files.delete(file); files.set(to, text); return { file: to }; }, throw: ({ file }) => { files.delete(file); }, set: ({ name, value }) => { settings[name] = value; }, news: () => ({ notes: [], gone: [] }), newest: () => null,
    finish: async ({ before }) => { await new Promise(r => setTimeout(r, 160)); const gap = before.endsWith(' ') ? '' : ' '; return /(bring|bringing|brings|leva|levar|levo)\s*$/i.test(before) ? gap + (like || (pt ? 'pipoca' : 'popcorn')) : ''; },
    learn: () => me, forget: ({ fact }) => me = fact ? me.filter(f => f !== fact) : [], bring: ({ what }) => what === 'state' ? { known: false, near: false, see: null, said: false } : no(), keep: no, sign_in: no, sign_out: no, folder: no, chain: no, gifs: no,
  };
  return { core: { invoke: async (name, args) => does[name]?.(args) }, event: { listen: async (name, f) => { heard[name] = f; return () => {}; } } };
}; };

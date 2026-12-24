// Gives the site what it borrows from the app: letters, springs, colors, walls, and the few logos it shows.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
const at = new URL('../', import.meta.url), ui = new URL('ui/', at), to = new URL('site/app/', at), read = f => readFileSync(new URL(f, ui), 'utf8');
rmSync(to, { recursive: true, force: true }); mkdirSync(to, { recursive: true });
for (const f of ['hanken-latin.woff2', 'hanken-latin-ext.woff2', 'spring.js', 'walls/rain.jpg', 'walls/mountain.jpg']) cpSync(new URL(f, ui), new URL(f.split('/').pop(), to));
const lines = (read('ours.txt') + '\n' + read('logos.txt')).split('\n').map(l => l.split('\t')), names = {};
for (const name of ['DotMoon', "McDonald's", 'Spotify']) { const one = lines.find(l => l[0] === name); if (!one?.[3]) throw new Error('No logo for ' + name); names[name] = { colors: one[2], art: one[3] }; }
const colors = read('note.js').match(/COLORS = (\[\[.+?\]\]);/)?.[1]; if (!colors) throw new Error('The colors moved.');
writeFileSync(new URL('own.js', to), `export const COLORS = ${colors};\nexport const NAMES = ${JSON.stringify(names)};\n`);

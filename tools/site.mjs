// Gives the site what it borrows from the app: letters, springs, and the drawing of names.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
const at = new URL('../', import.meta.url), ui = new URL('ui/', at), to = new URL('site/app/', at), read = f => readFileSync(new URL(f, ui), 'utf8');
rmSync(to, { recursive: true, force: true }); mkdirSync(to, { recursive: true });
for (const f of ['hanken-latin.woff2', 'hanken-latin-ext.woff2', 'spring.js']) cpSync(new URL(f, ui), new URL(f.split('/').pop(), to));
const sign = read('squiggle.js'); if (!sign.includes('.slice(0, 3)')) throw new Error('The signs are made differently now.'); writeFileSync(new URL('squiggle.js', to), sign.replace('.slice(0, 3)', '.slice(0, 9)')); // The app has room for three letters, the page for a whole name.

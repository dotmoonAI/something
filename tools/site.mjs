// Puts the app itself next to the site, so the page can show the real one.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
const at = new URL('../', import.meta.url), to = new URL('site/app/', at);
rmSync(to, { recursive: true, force: true }); mkdirSync(to, { recursive: true }); cpSync(new URL('ui/', at), to, { recursive: true });
const page = new URL('index.html', to), html = readFileSync(page, 'utf8'); if (!html.includes('<div id="wall">')) throw new Error('The page of the app looks different now.');
writeFileSync(page, html.replace('<title>', '<meta name="robots" content="noindex"><title>').replace('<div id="wall">', '<script>if (parent === window) location.replace("/something"); else window.__TAURI__ = parent.computer({});</script><style>header { display: none !important; }</style>\n<div id="wall">'));

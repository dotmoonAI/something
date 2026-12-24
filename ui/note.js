// What a note is: a title, a text, and how it looks. All of it is in one plain file.
/** Paper, what is written on it, and the line in the dark. */
export const COLORS = [['#ffb52e', '#2a1a00', '#ff9f1c'], ['#5ecbff', '#00263a', '#2ec4ff'], ['#ff6fa3', '#3d0018', '#ff4d8d'], ['#b794ff', '#1d0b3d', '#b48cff'], ['#5fe095', '#00301a', '#3ddc84'], ['#ff8a68', '#3b0d00', '#ff7a52'], ['#ffd94a', '#2e2300', '#ffd43b'], ['#4fdccb', '#002e29', '#2fd8c4']];
const LOOK = /\n*<!-- something (\{.*\}) -->\s*$/, PIC = String.raw`!\[([^\]\n]*)\]\((pictures\/[\w.-]+|https:\/\/(?:media\d*|i)\.giphy\.com\/[^\s)]+)\)`;
export const pictures = () => new RegExp(PIC, 'g');
export const picture = (src, name = '') => `![${name.replace(/[\]\n]/g, ' ')}](${src})`;
export const film = src => /\.(mp4|webm|mov)$/i.test(src);

export class Note {
  constructor({ file = null, text = '', time = Date.now() } = {}) { this.time = time; this.read(file, text); }
  read(file, raw) {
    const found = raw.match(LOOK); let look = {}; if (found) try { look = JSON.parse(found[1]) ?? {}; } catch { /* Somebody changed it by hand. Then it gets a new look. */ }
    this.file = file; this.text = found ? raw.slice(0, found.index) : raw.replace(/\n+$/, ''); this.title = look.title ?? file?.replace(/\.md$/i, '') ?? '';
    delete look.title; this.look = look; look.made ??= this.time; this.version = (this.version ?? 0) + 1;
  }
  get color() { return COLORS[(this.look.color ?? 0) % COLORS.length]; }
  get empty() { return !this.title.trim() && !this.text.trim() && !this.look.stuck?.length && !this.look.ink?.length; }
  /** Without a title it is called like its first words. */
  get name() { return this.title.trim().replace(/\s+/g, ' ') || this.words.slice(0, 48).trim(); }
  get words() { return this.text.replace(pictures(), ' ').replace(/\s+/g, ' ').trim(); }
  get raw() { const look = { ...this.look }; if (this.file?.replace(/\.md$/i, '') !== this.title) look.title = this.title; return `${this.text.replace(/\s+$/, '')}\n\n<!-- something ${JSON.stringify(look).replace(/>/g, '\\u003e')} -->\n`; }
  get at() { return new Date(this.look.made); }
}

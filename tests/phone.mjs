// A phone for the test in src/bring.rs. It says out loud what happens to it.
import { phone } from './other.mjs';
const friends = new Map(); let before = false;
const { port } = await phone({ me: 'a phone', friends, yes: see => { console.log('see ' + JSON.stringify(see)); return true; } }, line => {
  line.got = one => { console.log('got', one.file, Buffer.byteLength(one.text), one.files.map(f => f.length).join()); line.note(1, 'From the phone.md', 'look ![](pictures/other.png)\n\n<!-- something {"made":9} -->\n', { pictures: [['other.png', Buffer.alloc(300000, 9)]] }); };
  line.hears = said => { if (said.do === 'caught') { console.log('bye'); before = true; line.end(); } };
  line.ready.then(() => { if (before) console.log('again'); }, () => {});
});
console.log(port);

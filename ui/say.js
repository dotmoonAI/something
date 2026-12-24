// Every word the app says, in English and in Portuguese.
const PT = {
  'Write something.': 'Escreva alguma coisa.', 'Name': 'Nome', 'Today': 'Hoje', 'Yesterday': 'Ontem', 'New note': 'Nova nota', 'Settings': 'Ajustes', 'Find a note': 'Ache uma nota', 'Nothing with that in it.': 'Nada com isso.',
  '{Ctrl} and {N} for a new note, {K} to find one, {D} to draw, {E} for another color.': '{Ctrl} e {N} para uma nova nota, {K} para achar uma, {D} para desenhar, {E} para outra cor.',
  '{1} for pages, {2} for the pile, {3} for days, {,} for settings.': '{1} para páginas, {2} para a pilha, {3} para dias, {,} para ajustes.',
  'The page wears {wall}, in {letters} letters.': 'A página veste {wall}, com letras {letters}.', 'I write with {cursor}.': 'Escrevo com {cursor}.', 'The side shows {side}, {when}.': 'O lado mostra {side}, {when}.', 'My notes open as {open}.': 'Minhas notas abrem como {open}.', 'They are files in {folder}.': 'Elas são arquivos em {folder}.', 'You’re in as {who}.': 'Você entrou como {who}.', 'Sign out': 'Sair', 'This is Something {version}.': 'Este é o Something {version}.',
  'nothing': 'nada', 'morning hills': 'colinas de manhã', 'the sea': 'o mar', 'a pixel sunset': 'um pôr do sol em pixels', 'a rainy window': 'uma janela na chuva', 'mountains': 'montanhas', 'something of mine': 'algo meu', 'Yours': 'Seu', 'None': 'Nada',
  'normal': 'normais', 'thin': 'finas', 'fat': 'gordas', 'whatever fits': 'o que combinar', 'a line': 'uma linha', 'a marker': 'um marcador', 'a dot': 'um ponto', 'squiggles': 'rabiscos', 'names': 'nomes', 'dots': 'pontos', 'when I need them': 'quando eu preciso', 'always': 'sempre', 'pages': 'páginas', 'a pile': 'uma pilha', 'days': 'dias', 'this folder': 'esta pasta',
  'Notes that remember you.': 'Notas que lembram de você.', 'Come in with {google} or {github}.': 'Entre com {google} ou {github}.', 'Your browser is open. {stop}': 'Seu navegador abriu. {stop}', 'Never mind': 'Deixa pra lá', 'It’s your DotMoon account, the same one everywhere.': 'É a sua conta DotMoon, a mesma em todo lugar.',
  'Thrown away.': 'Jogada fora.', 'Bring it back': 'Trazer de volta', 'It saves itself.': 'Salva sozinho.', 'Draw. Esc when you’re done.': 'Desenhe. Esc quando terminar.', 'Somebody else wrote here too. Theirs is at the end.': 'Alguém também escreveu aqui. A parte dele está no fim.',
  'That didn’t work.': 'Não deu certo.', 'No internet.': 'Sem internet.', 'It’s gone.': 'Sumiu.', 'I’m not allowed to do that here.': 'Não posso fazer isso aqui.', 'There’s no room left on this disk.': 'Não há mais espaço neste disco.', 'I can’t keep that kind of file.': 'Não consigo guardar esse tipo de arquivo.', 'That took too long. Try again.': 'Demorou demais. Tente de novo.', 'Another app is signing in right now. Try again in a moment.': 'Outro app está entrando agora. Tente de novo daqui a pouco.',
  'There’s a newer one. {get}': 'Tem uma mais nova. {get}', 'Get it': 'Pegar', 'Getting it, {far}': 'Pegando, {far}', 'That arrived broken, so I left it. Try again.': 'Chegou quebrado, então deixei pra lá. Tente de novo.', 'I can’t change my own file here. Move me to another folder.': 'Não consigo mudar meu próprio arquivo aqui. Me mova para outra pasta.',
};
let pt = false; export const speak = portuguese => { pt = portuguese; document.documentElement.lang = pt ? 'pt-BR' : 'en'; };
export const say = text => pt ? PT[text] ?? text : text;
export const language = () => pt ? 'pt-BR' : 'en';
/** A sentence with things in it: { name: element }. */
export function sentence(text, things) { const out = document.createDocumentFragment(); for (const part of say(text).split(/(\{[^}]+\})/)) { const key = part.match(/^\{(.+)\}$/)?.[1]; out.append(key ? things(key) : part); } return out; }
export function day(date, now = new Date()) {
  const start = d => new Date(d.getFullYear(), d.getMonth(), d.getDate()), ago = Math.round((start(now) - start(date)) / 864e5); if (ago <= 0) return say('Today'); if (ago === 1) return say('Yesterday');
  const text = ago < 7 ? date.toLocaleDateString(language(), { weekday: 'long' }) : date.toLocaleDateString(language(), { day: 'numeric', month: 'long', ...(date.getFullYear() !== now.getFullYear() && { year: 'numeric' }) }); return text[0].toUpperCase() + text.slice(1);
}

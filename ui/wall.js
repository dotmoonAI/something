// What the page wears. Hills, the sea and the sunset are drawn here, live. Photos: rain by Thanun Buranapong, mountains by Dustin Scarpitti.
import { still } from './spring.js';
import { film } from './note.js';
const FRAG = `precision highp float; uniform vec2 res; uniform float t; uniform int a;
float h1(float n){return fract(sin(n*127.1)*43758.5453);} float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,w=.5;for(int i=0;i<4;i++){s+=w*n2(p);p=p*2.03+7.1;w*=.5;}return s;}
vec3 hills(vec2 u,float t){vec3 col=mix(vec3(1.,.72,.70),vec3(.33,.47,.90),smoothstep(.38,1.,u.y));float s=length((u-vec2(.70,.66))*vec2(1.6,1.));col+=vec3(1.,.75,.5)*.45*exp(-s*5.);col=mix(col,vec3(1.,.95,.86),smoothstep(.066,.062,s));
 for(int i=0;i<6;i++){float f=float(i);float top=.60-f*.098+(fbm(vec2(u.x*(1.3+f*.55)+f*13.7+t*.012*(f+1.),f*3.))-.5)*(.34-f*.02);float k=f/5.;vec3 m=mix(vec3(.86,.62,.80),vec3(.07,.13,.27),pow(k,.8));m=mix(m,vec3(1.,.76,.78),smoothstep(.0,.26,top-u.y)*.34*(1.-k));col=mix(col,m,smoothstep(-.0012,.0012,top-u.y));}return col;}
vec3 sea(vec2 u,float t){float H=.55;vec3 sky=mix(vec3(1.,.55,.36),vec3(.40,.20,.55),smoothstep(H,.84,u.y));sky=mix(sky,vec3(.10,.09,.30),smoothstep(.76,1.08,u.y));float cl=fbm(vec2(u.x*2.4+t*.02,u.y*11.));sky=mix(sky,vec3(1.,.62,.55),smoothstep(.5,.8,cl)*.45*smoothstep(1.,.6,u.y));float s=length((u-vec2(.90,H+.055))*vec2(1.6,1.));sky+=vec3(1.,.5,.25)*.5*exp(-s*6.);sky=mix(sky,vec3(1.,.93,.78),smoothstep(.081,.078,s));
 float d=max(H-u.y,0.);float z=1./(d+.035);vec2 p=vec2((u.x-.90)*z*1.25,z*2.1+t*.55);float w=n2(p*vec2(1.,2.2)+vec2(t*.15,0.))*.6+n2(p*vec2(2.7,5.3)-vec2(t*.2,0.))*.4;vec3 wat=mix(vec3(.93,.45,.40),vec3(.07,.09,.27),smoothstep(0.,.42,d));wat+=(w-.5)*vec3(.20,.13,.24)*smoothstep(0.,.08,d);float col=exp(-abs(u.x-.90)/(.045+d*.34)*1.2);wat+=vec3(1.,.72,.45)*col*smoothstep(.50,.74,w)*(1.15-d);
 return mix(wat,sky,smoothstep(-.001,.001,u.y-H));}
float bay(vec2 p){p=mod(p,4.);float x=p.x,y=p.y;float v=mod(x,2.)*2.+mod(y,2.)*3.-4.*mod(x,2.)*mod(y,2.);float X=floor(x/2.),Y=floor(y/2.);float w=X*2.+Y*3.-4.*X*Y;return (v*4.+w)/16.;}
vec3 pix(vec2 u,float t){t=floor(t*8.)/8.;vec2 g=floor(u*vec2(208.,130.));u=(g+.5)/vec2(208.,130.);float b=bay(g)-.5;float lv=floor((1.-u.y)*7.5+b*.95+.3);vec3 sky=lv<1.?vec3(.16,.10,.36):lv<2.?vec3(.30,.14,.50):lv<3.?vec3(.55,.20,.60):lv<4.?vec3(.86,.30,.56):lv<5.?vec3(.98,.50,.45):vec3(1.,.74,.42);
 float st=step(.9965,h2(g))*step(.62,u.y);sky=mix(sky,vec3(1.,.9,.95),st);float s=length((u-vec2(.88,.46))*vec2(1.6,1.));sky=mix(sky,vec3(1.,.93,.62),step(s,.15));
 float c=fbm(vec2(u.x*4.+t*.12,u.y*13.));sky=mix(sky,vec3(1.,.72,.70),step(.60,c)*step(.48,u.y)*step(u.y,.9));sky=mix(sky,vec3(1.,.88,.82),step(.67,c)*step(.48,u.y)*step(u.y,.9));
 for(int i=0;i<3;i++){float f=float(i);float X=u.x*(3.+f*1.6)+t*(.05+f*.09)+f*21.;float top=.40-f*.115+floor((fbm(vec2(X,f))-.5)*26.)/130.;float tr=fract(X*(3.4-f*.5));float id=h1(floor(X*(3.4-f*.5))+f*9.);float tree=step(.45,id)*max(0.,(.055+.03*id)*(1.-abs(tr-.5)*4.2));top+=floor(tree*130.)/130.*(f+.6)*.8;vec3 m=f<.5?vec3(.55,.22,.55):f<1.5?vec3(.28,.13,.44):vec3(.11,.07,.25);sky=mix(sky,m,step(u.y,top));}return sky;}
void main(){vec2 u=gl_FragCoord.xy/res;vec3 c=a==1?hills(u,t):a==2?sea(u,t):pix(u,t);gl_FragColor=vec4(clamp(c,0.,1.),1.);}`;
const SCENES = { hills: 1, sea: 2, sunset: 4 }, PHOTOS = { rain: 'walls/rain.jpg', mountains: 'walls/mountain.jpg' };
export const WALLS = [['', 'nothing'], ['hills', 'morning hills'], ['sea', 'the sea'], ['sunset', 'a pixel sunset'], ['rain', 'a rainy window'], ['mountains', 'mountains']];
export const kept = src => src.startsWith('pictures/') ? (/Windows|Android/.test(navigator.userAgent) ? 'http://kept.localhost/' : 'kept://localhost/') + src : src;

/** One moving picture. */
function painter(w, h) {
  const el = document.createElement('canvas'); el.width = w; el.height = h; const gl = el.getContext('webgl', { antialias: false, preserveDrawingBuffer: true }); if (!gl) return { el, draw() {}, end() {} };
  const sh = (kind, text) => { const s = gl.createShader(kind); gl.shaderSource(s, text); gl.compileShader(s); return s; }, p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0,1);}')); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(p); gl.useProgram(p);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(p, 0, 'p'); gl.vertexAttribPointer(gl.getAttribLocation(p, 'p'), 2, gl.FLOAT, false, 0, 0); const U = n => gl.getUniformLocation(p, n), [res, t, a] = ['res', 't', 'a'].map(U);
  return { el, draw(scene, time) { gl.viewport(0, 0, el.width, el.height); gl.uniform2f(res, el.width, el.height); gl.uniform1f(t, time); gl.uniform1i(a, scene); gl.drawArrays(gl.TRIANGLES, 0, 3); }, end() { gl.getExtension('WEBGL_lose_context')?.loseContext(); } };
}
const now = () => 30 + performance.now() / 1000;
/** Draws about 30 times a second, and only while somebody can see it. */
function live(draw) { let last = 0, on = true; const go = ms => { if (!on) return; requestAnimationFrame(go); if (ms - last < 30 || document.hidden || last && still.matches) return; last = ms; draw(); }; requestAnimationFrame(go); return () => { on = false; }; }

export function dress(wall) {
  let is = null, top = null; const size = () => { const k = Math.min(1, 1100 / innerWidth); return [Math.round(innerWidth * k), Math.round(innerHeight * k)]; };
  /** `from` is where on the window the new one grows out of. */
  return function wear(what, from) {
    what ??= ''; if (what === is) return; is = what; const old = top, box = document.createElement('div'); let el, stop;
    if (!what) { el = document.createElement('div'); el.className = 'none'; } else if (SCENES[what]) { const p = painter(...size()); el = p.el; const off = live(() => p.draw(SCENES[what], now())); p.draw(SCENES[what], now()); stop = () => { off(); p.end(); }; }
    else { const src = PHOTOS[what] ?? kept(what); el = document.createElement(film(src) ? 'video' : 'img'); if (film(src)) Object.assign(el, { muted: true, loop: true, autoplay: true, playsInline: true }); el.src = src; }
    el.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover'; box.append(el); if (what) box.append(document.createElement('i')); const dim = box.querySelector('i'); if (dim) dim.style.cssText = 'position:absolute;inset:0'; wall.append(box); top = { box, stop };
    const bye = () => { if (old) { old.stop?.(); old.box.remove(); } }; if (!old || still.matches) return bye();
    const [x, y] = from ?? [innerWidth / 2, innerHeight / 2], ready = el.decode?.().catch(() => {}) ?? Promise.resolve(); box.style.clipPath = `circle(0 at ${x}px ${y}px)`;
    ready.then(() => box.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 20}px at ${x}px ${y}px)`] }, { duration: 850, easing: 'cubic-bezier(.6, 0, .2, 1)' }).finished).then(() => { box.style.clipPath = ''; bye(); }, bye);
  };
}
/** Small ones to choose from. */
export function samples(to, on, pick, own, say) {
  const p = painter(256, 160), pens = []; for (const [i, [id]] of WALLS.entries()) { const b = document.createElement('button'); b.style.setProperty('--i', i); b.dataset.wall = id; if (SCENES[id]) { const c = document.createElement('canvas'); c.width = 256; c.height = 160; b.append(c); pens.push([c.getContext('2d'), SCENES[id]]); } else if (PHOTOS[id]) b.style.backgroundImage = `url(${PHOTOS[id]})`; else b.textContent = say('None'); b.onclick = () => pick(id, b); to.append(b); }
  const mine = document.createElement('button'); mine.style.setProperty('--i', WALLS.length); mine.dataset.wall = 'own'; mine.textContent = say('Yours'); mine.onclick = () => own(mine); to.append(mine);
  const show = id => { for (const b of to.children) b.classList.toggle('on', b.dataset.wall === id || b === mine && !WALLS.some(w => w[0] === id)); }; show(on);
  const off = live(() => { for (const [c, s] of pens) { p.draw(s, now()); c.drawImage(p.el, 0, 0); } }); return { show, end() { off(); p.end(); } };
}

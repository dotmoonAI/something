// A thick line you can grab. It becomes any shape, and it is made of rubber.
import { clamp, mix } from './app/spring.js';
const N = 320, FINE = 3, M = (N - 1) * FINE + 1, SIDES = 32, CAP = 8, RINGS = M + 2 * CAP, ROUND = Array.from({ length: SIDES }, (_, j) => [Math.cos(j / SIDES * Math.PI * 2), Math.sin(j / SIDES * Math.PI * 2)]), NS = 'http://www.w3.org/2000/svg';
const HEAD = `#version 300 es\nprecision highp float;`;
const TUBE = [`${HEAD} in vec3 at; in vec3 up; in vec2 more; uniform vec3 size; out vec3 n; out vec2 m; void main() { n = up; m = more; gl_Position = vec4(at.x / size.x * 2. - 1., 1. - at.y / size.y * 2., -at.z / size.z, 1.); }`,
  `${HEAD} in vec3 n; in vec2 m; uniform vec3 c0, c1, c2, c3, lamp, sky; out vec4 o; void main() {
    vec3 N = normalize(n), base = m.x < .333 ? mix(c0, c1, smoothstep(0., .333, m.x)) : m.x < .667 ? mix(c1, c2, smoothstep(.333, .667, m.x)) : mix(c2, c3, smoothstep(.667, 1., m.x)), L = normalize(lamp), R = reflect(vec3(0, 0, -1), N); base *= base;
    float lit = clamp(dot(N, L) * .5 + .5, 0., 1.), edge = pow(1. - clamp(N.z, 0., 1.), 2.6);
    vec3 c = base * mix(.30, 1.12 - .22 * min(min(base.r, base.g), base.b), smoothstep(.12, 1., lit)); c += base * base * .22 * (1. - lit) * (1. - min(min(base.r, base.g), base.b) * .8); vec3 room = sky * sky; c = mix(c, base * .45 + room * .55, edge * .5 * (.35 + .65 * lit)); c += room * base * .35 * clamp(-N.y * .6 + .2, 0., 1.);
    float box = smoothstep(.56, .70, dot(R, L)) * .30, spot = pow(clamp(dot(R, L), 0., 1.), 70.) * .95, low = smoothstep(.55, .95, dot(R, normalize(vec3(-lamp.x, -1.1, .5)))) * .16;
    c = c * (1. - m.y * .58) + (box + spot + low) * (1. - m.y * .8); o = vec4(sqrt(clamp(c, 0., 1.)), 1.); }`];
const SHADE = [`${HEAD} in vec4 at; uniform vec3 size; out float s, f; void main() { s = at.z; f = at.w; gl_Position = vec4(at.x / size.x * 2. - 1., 1. - at.y / size.y * 2., 0., 1.); }`,
  `${HEAD} in float s, f; uniform vec3 b; out vec4 o; void main() { float k = max(exp(-s * s * 3.6) - .027, 0.) * .34 * smoothstep(0., 1., f); o = vec4(b * k, k); }`];
export const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255);

export function rope(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true }); if (!gl) return null;
  const build = ([v, f]) => { const p = gl.createProgram(); for (const [kind, text] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const s = gl.createShader(kind); gl.shaderSource(s, text); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); } gl.linkProgram(p); return p; };
  const tube = build(TUBE), shade = build(SHADE), mesh = new Float32Array(RINGS * SIDES * 8), flat = new Float32Array(N * 3 * 4), meshAt = gl.createBuffer(), flatAt = gl.createBuffer(), corners = gl.createBuffer(), bands = gl.createBuffer(), tubes = gl.createVertexArray(), shades = gl.createVertexArray();
  const tri = []; for (let i = 0; i < RINGS - 1; i++) for (let j = 0; j < SIDES; j++) { const a = i * SIDES + j, b = i * SIDES + (j + 1) % SIDES; tri.push(a, b, a + SIDES, b, b + SIDES, a + SIDES); }
  const band = []; for (let i = 0; i < N - 1; i++) for (let j = 0; j < 2; j++) { const a = i * 3 + j; band.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); }
  const hook = (p, name, n, step, from) => { const at = gl.getAttribLocation(p, name); if (at < 0) return; gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, n, gl.FLOAT, false, step * 4, from * 4); };
  gl.bindVertexArray(tubes); gl.bindBuffer(gl.ARRAY_BUFFER, meshAt); gl.bufferData(gl.ARRAY_BUFFER, mesh, gl.DYNAMIC_DRAW); hook(tube, 'at', 3, 8, 0); hook(tube, 'up', 3, 8, 3); hook(tube, 'more', 2, 8, 6); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, corners); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(tri), gl.STATIC_DRAW);
  gl.bindVertexArray(shades); gl.bindBuffer(gl.ARRAY_BUFFER, flatAt); gl.bufferData(gl.ARRAY_BUFFER, flat, gl.DYNAMIC_DRAW); hook(shade, 'at', 4, 4, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bands); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(band), gl.STATIC_DRAW);
  const uni = (p, ...names) => Object.fromEntries(names.map(n => [n, gl.getUniformLocation(p, n)])), T = uni(tube, 'size', 'c0', 'c1', 'c2', 'c3', 'lamp', 'sky'), S = uni(shade, 'size', 'b');

  // Where each point belongs, how far away from there it is, and how fast.
  const home = Array.from({ length: N }, () => ({ x: 0, y: 0, z: 0, dim: 0 })), at = home.map(() => ({ x: 0, y: 0, z: 0, dim: 0, dx: 0, dy: 0, vx: 0, vy: 0, fat: 1 })), fine = Array.from({ length: M }, () => ({ x: 0, y: 0, z: 0, dim: 0, fat: 1 }));
  let W = 1, H = 1, box = { x: 0, y: 0, w: 1, h: 1 }, thick = 20, colors = null, sky = [1, 1, 1], held = null, ready = false, bumps = [], calmer = 0, ringed = false;
  /** Lays a shape down in the box: a place for every point, and which part goes over which. */
  function lay({ d, thick: fat, small = 1, still: plain, ring, box: place = box }) {
    const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); const long = p.getTotalLength(), raw = Array.from({ length: N }, (_, i) => p.getPointAtLength(long * i / (N - 1))), xs = raw.map(q => q.x), ys = raw.map(q => q.y), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), pad = fat;
    const k = plain ? Math.min(place.w, place.h * 1.6) / 175 : Math.min(place.w / (x1 - x0 + 2 * pad), place.h / (y1 - y0 + 2 * pad)) * small, T = fat * k, home = raw.map(q => ({ x: place.x + (q.x - (x0 + x1) / 2) * k, y: place.y + (q.y - (y0 + y1) / 2) * k, z: 0, dim: 0 })); if (plain) return { home, thick: T, ring };
    // Rubber this thick has no corners.
    const apart = long * k / (N - 1), often = Math.min(200, Math.ceil((T * .8 / apart) ** 2)); for (let turn = 0; turn < often; turn++) { const next = home.map((h, i) => i && i < N - 1 ? [(home[i - 1].x + 2 * h.x + home[i + 1].x) / 4, (home[i - 1].y + 2 * h.y + home[i + 1].y) / 4] : [h.x, h.y]); home.forEach((h, i) => { [h.x, h.y] = next[i]; }); }
    // Where it crosses itself, the later part goes over the earlier one.
    const r = T * 1.02, reach = Math.max(20, Math.ceil(3.4 * T / apart)); if (!ring) for (let turn = 0; turn < 50; turn++) { for (let i = 0; i < N; i += 2) for (let j = i + reach; j < N; j += 2) { const X = home[i].x - home[j].x, Y = home[i].y - home[j].y, d = Math.sqrt(X * X + Y * Y); if (d >= 2 * r) continue; const miss = Math.sqrt(4 * r * r - d * d) - (home[j].z - home[i].z); if (miss > 0) { const e = miss * .3; for (const n of [0, 1]) { if (home[i + n]) home[i + n].z -= e; if (home[j + n]) home[j + n].z += e; } } if (turn === 49) for (const n of [0, 1]) if (home[i + n]) home[i + n].dim = Math.max(home[i + n].dim, (1 - d / (2 * r)) * Math.min(1, (j - i - reach) / reach)); } const z = home.map(h => h.z); for (let i = 1; i < N - 1; i++) home[i].z = (z[i - 1] + z[i] * 2 + z[i + 1]) / 4; }
    for (let turn = 0; turn < 12; turn++) { const dim = home.map(h => h.dim); for (let i = 1; i < N - 1; i++) home[i].dim = (dim[i - 1] + dim[i] * 2 + dim[i + 1]) / 4; }
    return { home, thick: T, ring };
  }
  /** Somewhere between two shapes. It leaves with one end first, like a snake. */
  function between(A, B, k, sudden) {
    for (let i = 0; i < N; i++) { const h = home[i], a = A.home[i], b = B.home[i], e = k <= 0 ? 0 : k >= 1 ? 1 : (t => t * t * (3 - 2 * t))(clamp(k * 1.7 - i / N * .7)), x = mix(a.x, b.x, e), y = mix(a.y, b.y, e); if (ready) { const lag = sudden ? 1 : .8; at[i].dx += (h.x - x) * lag; at[i].dy += (h.y - y) * lag; } h.x = x; h.y = y; h.z = mix(a.z, b.z, e); h.dim = mix(a.dim, b.dim, e) * (1 - Math.sin(e * Math.PI) * .6); }
    thick = mix(A.thick, B.thick, k); ready = true; ringed = !!(k > .5 ? B : A).ring; calmer = Math.round(Math.sin(clamp(k) * Math.PI) ** .6 * 130);
  }
  const near = (x, y) => { let best = null, d = 1e9; at.forEach((a, i) => { const e = Math.hypot(a.x - x, a.y - y); if (e < d) { d = e; best = i; } }); return { i: best, d }; };
  return {
    lay, between, size(w, h, where) { W = w; H = h; box = where; ready = false; const ratio = Math.min(2, devicePixelRatio || 1); canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio); },
    /** A lump that runs through it, from one end to the other. */
    swallow(seconds, then) { bumps.push({ t: 0, seconds, then }); }, get swallowing() { return bumps.length; },
    push(x, y, force) { for (const a of at) { const X = a.x - x, Y = a.y - y, d = Math.hypot(X, Y) || 1, k = force / (1 + d / 160); a.vx += X / d * k; a.vy += Y / d * k; } }, squeeze(k) { for (const a of at) { a.vx -= (a.x - box.x) * k; a.vy -= (a.y - box.y) * k; } },
    where: i => at[clamp(i, 0, N - 1)], get stretch() { return held ? Math.hypot(at[held.i].dx, at[held.i].dy) : 0; },
    touches: (x, y) => near(x, y).d < Math.max(thick * 2.2, 30),
    grab(x, y) { const n = near(x, y); held = { i: n.i, x, y, ox: at[n.i].x - x, oy: at[n.i].y - y }; }, pull(x, y) { if (held) { held.x = x; held.y = y; } }, let() { held = null; }, get held() { return !!held; },
    /** The mouse goes through it, like a hand over strings. */
    brush(x, y, vx, vy) { if (held) return; for (const a of at) { const d = Math.hypot(a.x - x, a.y - y), k = Math.max(0, 1 - d / (thick * 2.6)); if (k) { a.vx += clamp(vx, -900, 900) * k * .16; a.vy += clamp(vy, -900, 900) * k * .16; } } },
    /** `lamp` is where the light comes from, `tint` its four colors, `room` the color all around it. */
    draw(step, lamp, tint, room, calm, tilt = [0, 0]) {
      const n = calm ? 1 : Math.max(1, Math.ceil(step / .003)), d = step / n, wide = thick; colors = tint; sky = room;
      for (let turn = 0; turn < n; turn++) {
        if (calm) for (const a of at) { a.dx = a.dy = a.vx = a.vy = 0; }
        for (let i = 0; i < N; i++) { const a = at[i], l = at[i - 1] ?? a, r = at[i + 1] ?? a, l2 = at[i - 3] ?? l, r2 = at[i + 3] ?? r; a.vx += ((l.dx + r.dx - 2 * a.dx) * 9000 + (l2.dx + r2.dx - 2 * a.dx) * 2600 - a.dx * 105 - a.vx * 6.2 + (l.vx + r.vx - 2 * a.vx) * 60) * d; a.vy += ((l.dy + r.dy - 2 * a.dy) * 9000 + (l2.dy + r2.dy - 2 * a.dy) * 2600 - a.dy * 105 - a.vy * 6.2 + (l.vy + r.vy - 2 * a.vy) * 60) * d; }
        if (held) for (let i = Math.max(0, held.i - 16); i <= Math.min(N - 1, held.i + 16); i++) { const a = at[i], k = 1 - (1 - Math.cos((i - held.i) / 16 * Math.PI)) * .11, X = held.x + held.ox - home[held.i].x, Y = held.y + held.oy - home[held.i].y, long = Math.hypot(X, Y), max = Math.min(W, H) * .62, s = long ? max * Math.tanh(long / max) / long : 1; a.vx = (X * s * k - a.dx) * 38; a.vy = (Y * s * k - a.dy) * 38; }
        for (const a of at) { a.dx += a.vx * d; a.dy += a.vy * d; }
      }
      bumps = bumps.filter(b => { b.t += step / b.seconds; if (b.t < 1.06) return true; b.then?.(); return false; });
      at.forEach((a, i) => { a.x = home[i].x + a.dx + home[i].z * tilt[0]; a.y = home[i].y + a.dy + home[i].z * tilt[1]; a.z = home[i].z; a.dim = home[i].dim; a.fat = 1; for (const b of bumps) a.fat += .85 * Math.exp(-(((i / N - b.t) / .028) ** 2)); });
      for (let turn = 0; turn < 14 + calmer; turn++) { let x = at[0].x, y = at[0].y; for (let i = 1; i < N - 1; i++) { const a = at[i], r = at[i + 1], X = a.x, Y = a.y; a.x = (x + 2 * X + r.x) / 4; a.y = (y + 2 * Y + r.y) / 4; x = X; y = Y; } }
      // A round curve through all the points, so a tight bend has no corners.
      for (let i = 0; i < M; i++) { const j = Math.min(N - 2, Math.floor(i / FINE)), u = i / FINE - j, p = at[Math.max(0, j - 1)], q = at[j], r = at[j + 1], o = at[Math.min(N - 1, j + 2)], to = fine[i], w0 = u * (u * (2 - u) - 1) / 2, w1 = (u * u * (3 * u - 5) + 2) / 2, w2 = u * (u * (4 - 3 * u) + 1) / 2, w3 = u * u * (u - 1) / 2; for (const c of ['x', 'y', 'z']) to[c] = p[c] * w0 + q[c] * w1 + r[c] * w2 + o[c] * w3; to.dim = mix(q.dim, r.dim, u); to.fat = mix(q.fat, r.fat, u); }
      // Around every point a ring, and at the two ends half a ball.
      let m = 0; for (let q = 0; q < RINGS; q++) { const i = clamp(q - CAP, 0, M - 1), a = fine[i], l = fine[Math.max(0, i - 3)], r = fine[Math.min(M - 1, i + 3)]; let tx = r.x - l.x, ty = r.y - l.y, tz = r.z - l.z; const t = Math.hypot(tx, ty, tz) || 1; tx /= t; ty /= t; tz /= t; const f = Math.hypot(tx, ty) || 1, nx = -ty / f, ny = tx / f, bx = -tz * ny, by = tz * nx, bz = tx * ny - ty * nx;
        const cap = q < CAP ? (CAP - q) / CAP : q >= M + CAP ? (q - M - CAP + 1) / CAP : 0, side = q < CAP ? -1 : 1, turn = cap * Math.PI / 2, fat = wide * a.fat, k = Math.cos(turn), R = fat * Math.max(.001, k), out = Math.sin(turn) * side;
        for (let j = 0; j < SIDES; j++) { const c = ROUND[j][0], s = ROUND[j][1], X = nx * c + bx * s, Y = ny * c + by * s, Z = bz * s; mesh[m++] = a.x + X * R + tx * out * fat; mesh[m++] = a.y + Y * R + ty * out * fat; mesh[m++] = a.z + Z * R + tz * out * fat; mesh[m++] = X * k + tx * out; mesh[m++] = -(Y * k + ty * out); mesh[m++] = Z * k + tz * out; mesh[m++] = i / (M - 1); mesh[m++] = a.dim; } }
      let e = 0; const shut = ringed && Math.hypot(at[0].x - at[N - 1].x, at[0].y - at[N - 1].y) < wide * 1.2, apartNow = Math.hypot(at[N >> 1].x - at[(N >> 1) + 1].x, at[N >> 1].y - at[(N >> 1) + 1].y); for (let i = 0; i < N; i++) { const a = at[i], l = at[Math.max(0, i - 2)], r = at[Math.min(N - 1, i + 2)], tx = r.x - l.x, ty = r.y - l.y, t = Math.hypot(tx, ty) || 1, R = wide * 2.3 * Math.sqrt(a.fat); const more = shut ? i ? i === N - 1 ? wide * .8 : 0 : -wide * .8 : 0; for (const s of [-1, 0, 1]) { flat[e++] = a.x - ty / t * R * s + tx / t * more; flat[e++] = a.y + tx / t * R * s + wide * 1.35 + ty / t * more; flat[e++] = s; flat[e++] = shut ? 1 : clamp((apartNow * N / wide - 1.5) / 3) * Math.min(1, Math.min(i, N - 1 - i) * apartNow / (wide * 1.7)); } }
      gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(shade); gl.uniform3f(S.size, W, H, 1); gl.uniform3fv(S.b, sky.map(v => v * v * .3)); gl.bindVertexArray(shades); gl.bindBuffer(gl.ARRAY_BUFFER, flatAt); gl.bufferSubData(gl.ARRAY_BUFFER, 0, flat); gl.drawElements(gl.TRIANGLES, band.length, gl.UNSIGNED_SHORT, 0);
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.useProgram(tube); gl.uniform3f(T.size, W, H, 2000); colors.forEach((c, i) => gl.uniform3fv(T['c' + i], c)); gl.uniform3fv(T.sky, sky); gl.uniform3f(T.lamp, ...lamp); gl.bindVertexArray(tubes); gl.bindBuffer(gl.ARRAY_BUFFER, meshAt); gl.bufferSubData(gl.ARRAY_BUFFER, 0, mesh); gl.drawElements(gl.TRIANGLES, tri.length, gl.UNSIGNED_SHORT, 0);
      return at.reduce((m, a) => Math.max(m, Math.abs(a.vx) + Math.abs(a.vy) + Math.abs(a.dx) + Math.abs(a.dy)), 0);
    },
    clear() { gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); },
  };
}

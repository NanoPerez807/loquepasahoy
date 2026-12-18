/* El villancico de tu pueblo (gratis, desde el 18-12-2026 hasta Reyes) · loquepasahoy.es
   Tres vecinos y una oveja cantan «La Marimorena» (popular, sin autor) con una letra hecha para cada uno de los 69.058 pueblos: el nombre, dos remates que riman
   con él y una copla con la catástrofe que lo tiró en el juego (o con que sigue en pie). Se canta de verdad, aquí, en el dispositivo: la voz sale de un banco de
   sílabas pequeño (data/voz.json, sacado de una voz de dominio público, «davefx», CC0) y la música se sintetiza. Mientras suena se graba el vídeo (9:16) para
   mandarlo o subirlo: no se sube a ningún sitio. index.html solo descarga este archivo al abrir la ventana (viAbre). Cómo va por dentro, en web/LEEME.md. */
(function () {
'use strict';
/* ---------- 1. La voz: banco de sílabas (data/voz.json) + notas → sonido. Cada cuadro (5 ms) del banco guarda la forma de la boca (24 LSF), el volumen y si
   vibran las cuerdas; aquí se encadenan las sílabas y se cantan a la nota que toque (filtro LPC con impulsos a la nota + aire). */
const SR = 22050, CU = 0.005;                      // frecuencia de muestreo · lo que dura un cuadro
function leeBanco(J) {
  const s = atob(J.d), p = J.p, f = p + 2, n = s.length / f, w = new Float32Array(n * p), g = new Float32Array(n), v = new Uint8Array(n);
  for (let i = 0; i < n; i++) { for (let k = 0; k < p; k++) w[i * p + k] = J.lo[k] + (J.hi[k] - J.lo[k]) * s.charCodeAt(i * f + k) / 255; g[i] = s.charCodeAt(i * f + p) / 2.5 - 80; v[i] = s.charCodeAt(i * f + p + 1); }
  return { p, u: J.u, w, g, v };
}
const GRUPOS = { pl: 1, pr: 1, Bl: 1, Br: 1, tr: 1, Dr: 1, kl: 1, kr: 1, Gl: 1, Gr: 1, fl: 1, fr: 1 };
const MUDAS = 'ptkc', SOPLA = 'sfzxS';
/* de las sílabas (con su hora t y lo que duran, d) a una pista de cuadros. Los trozos del banco son «+sa» (del centro de la s al centro de la a) y «-as» (del
   centro de la a al centro de la s); entre los dos, la vocal se sostiene lo que dure la nota. La vocal empieza justo en el golpe (s.t). */
function pista(B, sil, T0, T1) {
  const p = B.p, N = Math.ceil((T1 - T0) / CU) + 2, W = new Float32Array(N * p), G = new Float32Array(N).fill(-120), V = new Uint8Array(N), hay = new Uint8Array(N);
  const cua = (t) => Math.round((t - T0) / CU);
  const pon = (n, f, g, v) => { if (n < 0 || n >= N) return; for (let k = 0; k < p; k++) W[n * p + k] = B.w[f * p + k]; G[n] = g; V[n] = v; hay[n] = 1; };
  const mezcla = (a, b, u, g, v, n) => { if (n < 0 || n >= N) return; for (let k = 0; k < p; k++) W[n * p + k] = B.w[a * p + k] * (1 - u) + B.w[b * p + k] * u; G[n] = g; V[n] = v; hay[n] = 1; };
  const trozo = (c) => { const x = B.u[c]; return x ? { i: x[0], n: x[1], b: x[2] } : null; };
  const vocal = (v, c) => (trozo('-' + v + (c || 'n')) || trozo('-' + v + 'n')).i;      // el centro de una vocal
  const grupo = (o) => (o.length >= 2 && GRUPOS[o[o.length - 2] + o[o.length - 1]] ? o[o.length - 2] + o[o.length - 1] : o.length ? o[o.length - 1] : '');
  for (let q = 0; q < sil.length; q++) {
    const s = sil[q], ant = q > 0 && !sil[q - 1].fin ? sil[q - 1] : null, sig = !s.fin && q + 1 < sil.length ? sil[q + 1] : null, V1 = s.gl || s.v;
    const cl = grupo(s.on || []), U = cl ? trozo('+' + cl + V1) : null, tv = cua(s.t) - (s.gl ? 5 : 0), ini = U ? tv - U.b : tv;
    const tS = sig ? cua(sig.t) - (sig.gl ? 5 : 0) : cua(s.t + s.d), clS = sig ? grupo(sig.on || []) : '', US = clS ? trozo('+' + clS + (sig.gl || sig.v)) : null, iniS = US ? tS - US.b : tS;
    const cad = (s.co || []).concat(clS ? [clS[0]] : []), V2 = s.h || s.v, X = cad[0] ? trozo('-' + V2 + cad[0]) : null;   // las consonantes hasta la siguiente vocal
    let cola = 0; const queda = [];                   // cuánto se queda en cada consonante
    for (let k = 0; k < cad.length; k++) { const c = cad[k], ult = k === cad.length - 1 && clS;
      const n = ult ? (MUDAS.includes(c) ? 7 : 'bdg'.includes(c) ? 3 : 'BDGr'.includes(c) ? 0 : SOPLA.includes(c) ? 4 : 3) : sig ? (SOPLA.includes(c) ? 6 : c === 'r' ? 4 : 'nmNl'.includes(c) ? 9 : 5) : ('sz'.includes(c) ? 18 : 12); queda.push(n); cola += n; }
    const finX = iniS - cola, A = [], C = [];
    if (U) for (let k = U.b; k < U.n; k++) A.push(U.i + k); else A.push(vocal(V1, cad[0]));
    if (X) for (let k = 0; k < X.n; k++) C.push(X.i + k);
    if (U) for (let k = 0; k < U.b; k++) pon(ini + k, U.i + k, B.g[U.i + k], B.v[U.i + k]);
    if (!ant && U && !MUDAS.includes(cl[0])) { const m = SOPLA.includes(cl[0]) ? 12 : 9; for (let k = 1; k <= m; k++) pon(ini - k, U.i, B.g[U.i] - 26 * (k / m) * (k / m), B.v[U.i]); }   // después de una pausa, entra suave
    const zF = X ? finX : iniS, nA = A.length, nC = C.length, libre = zF - tv + (X ? 1 : 0), hueco = libre - nA - nC;
    if (s.gl || s.h || hueco >= 0) {
      let n = tv; const usa = A.slice(0, s.gl ? Math.min(nA, 4) : nA); for (const f of usa) pon(n++, f, B.g[f], B.v[f]);
      const fA = usa[usa.length - 1], centro = vocal(s.v, 'n'), dest = nC ? C[0] : s.h ? vocal(s.h, 'n') : centro, n1 = zF - nC + 1; let desde = fA;
      const va = (a, b, u) => B.g[a] + (B.g[b] - B.g[a]) * u;
      if (s.gl) { const L = Math.min(9, Math.max(2, Math.round((n1 - n) * 0.5))); for (let k = 1; k <= L; k++) mezcla(fA, centro, k / L, va(fA, centro, k / L), 1, n++); desde = centro; }
      if (s.h) { const L = Math.min(14, Math.max(3, Math.round((n1 - n) * 0.55))), m = Math.max(0, n1 - L - n); for (let k = 0; k < m; k++) mezcla(desde, centro, Math.min(1, k / 8), va(desde, centro, Math.min(1, k / 8)), 1, n++);
        const d2 = m ? centro : desde; for (let k = 1; k <= L; k++) mezcla(d2, dest, k / L, va(d2, dest, k / L), 1, n++); }
      else { const L = Math.max(0, n1 - n); for (let k = 1; k <= L; k++) mezcla(desde, dest, k / (L + 1), va(desde, dest, k / (L + 1)), 1, n++); }
      let z = n1; for (const f of C) pon(z++, f, B.g[f], B.v[f]);
    } else { const T = A.concat(C), L = Math.max(2, libre); for (let k = 0; k < L; k++) { const f = T[Math.round(k * (T.length - 1) / (L - 1))]; pon(tv + k, f, B.g[f], B.v[f]); } }   // no cabe entera: se aprieta
    if (nC && hueco >= 0 && !s.gl && !s.h) { const J = zF - nC + 1; if (J > tv + 2 && J < N - 6) for (let k = 0; k < p; k++) { const d = W[J * p + k] - W[(J - 1) * p + k]; for (let j = 0; j < 6; j++) { const f = 0.5 * d * (1 - (j + 0.5) / 6); if (J - 1 - j > tv) W[(J - 1 - j) * p + k] += f; if (J + j <= zF) W[(J + j) * p + k] -= f; } } }   // la unión, sin salto
    let n = finX + 1, fAnt = nC ? C[nC - 1] : A[nA - 1];
    for (let k = 0; k < cad.length; k++) { const c = cad[k], Z = k ? trozo('-' + V2 + c) : null, fC = Z ? Z.i + Z.n - 1 : fAnt, fS = k === cad.length - 1 && US ? US.i : fC;
      for (let j = 0; j < queda[k]; j++) { const u = (j + 1) / (queda[k] + 1); if (MUDAS.includes(c)) mezcla(fC, fS, u, -95, 0, n++); else mezcla(k && j < 3 ? fAnt : fC, fS, k && j < 3 ? (j + 1) / 4 : u, B.g[fC] + (B.g[fS] - B.g[fC]) * u - (sig ? 0 : 22 * u * u), B.v[fC], n++); }
      fAnt = fC; }
    if (!sig && !cad.length) for (let k = 0; k < 14; k++) { const m = zF + k; if (m >= N || m < 1) break; for (let j = 0; j < p; j++) W[m * p + j] = W[(zF - 1) * p + j]; hay[m] = 1; V[m] = 1; G[m] = G[zF - 1] - 30 * ((k + 1) / 14) * ((k + 1) / 14); }
    if (!U && !ant) for (let k = 0; k < 4; k++) if (tv + k >= 0) G[tv + k] -= 16 * (1 - k / 4);
    if (!U && ant && ant.v === s.v && !(ant.co || []).length) for (let k = -4; k <= 4; k++) { const m = tv + k; if (m >= 0 && m < N) G[m] -= 6 * (1 - Math.abs(k) / 5); }   // dos vocales iguales seguidas: se marcan las dos
  }
  return { W, G, V, hay, N, T0, p };
}
const lpP = new Float64Array(64), lpQ = new Float64Array(64);
function lpcDe(w, p, a) {                           // LSF → coeficientes del filtro
  lpP.fill(0); lpQ.fill(0); lpP[0] = 1; lpQ[0] = 1; let n = 0;
  for (let k = 0; k < p >> 1; k++) { const c = -2 * Math.cos(w[2 * k]), d = -2 * Math.cos(w[2 * k + 1]); n += 2; for (let i = n; i >= 1; i--) { lpP[i] += c * lpP[i - 1] + (i > 1 ? lpP[i - 2] : 0); lpQ[i] += d * lpQ[i - 1] + (i > 1 ? lpQ[i - 2] : 0); } }
  for (let i = 1; i <= p; i++) a[i - 1] = 0.5 * (lpP[i] + lpP[i - 1] + lpQ[i] - lpQ[i - 1]);
}
function potencia(a, p, w0) {                       // lo que suena el filtro con los armónicos de esa nota (para que todas suenen igual de fuerte)
  let s = 0, n = 0; for (let w = w0; w < 3 && n < 110; w += w0, n++) { const co = Math.cos(w), c = 2 * co; let b1 = 0, b2 = 0; for (let k = p - 1; k >= 0; k--) { const b = a[k] + c * b1 - b2; b2 = b1; b1 = b; }
    const re = 1 + b1 * co - b2, im = b1 * Math.sin(w); s += 1 / (re * re + im * im + 1e-9); } return Math.max(1e-6, s * w0 / Math.PI);
}
const FASES = 32, TAPS = 12, SINC = (() => { const t = new Float32Array(FASES * TAPS); for (let f = 0; f < FASES; f++) for (let k = 0; k < TAPS; k++) { const x = k - TAPS / 2 + 1 - f / FASES, y = 0.92 * x; t[f * TAPS + k] = Math.abs(x) < TAPS / 2 ? (Math.abs(y) < 1e-9 ? 0.92 : Math.sin(Math.PI * y) / (Math.PI * x)) * (0.5 + 0.5 * Math.cos(Math.PI * x / (TAPS / 2))) : 0; } return t; })();
let semilla = 12345; const azar = () => { semilla = (semilla * 1664525 + 1013904223) >>> 0; return semilla / 4294967296; };
/* canta una pista: z = { s: tamaño de la boca (1 la del banco; más, más pequeño el muñeco), f0(t): Hz, gl, gr: volumen por canal, ret: retraso (s) } y lo suma a [L, R] */
function canta(P, z, out) {
  const { W, G, V, hay, N, p } = P, s = z.s || 1, M = Math.floor(N * CU * SR * s), y = new Float32Array(M + 64), ex = new Float32Array(M + 64), a = new Float64Array(p), mem = new Float64Array(p), w = new Float64Array(p), paso = 44;
  let fase = 0.999, gA = 0, vA = 0, lP = 0, lN = 0; const kL = 1 - Math.exp(-2 * Math.PI * 3000 / (SR * s)), aire = z.aire == null ? 1 : z.aire;
  for (let n = 0; n < M; n += paso) {
    const t = n / (SR * s), x = t / CU, i = Math.min(N - 2, Math.floor(x)), u = x - i; if (!hay[i] && !hay[i + 1]) { gA = 0; mem.fill(0); continue; }
    const ia = hay[i] ? i : i + 1, ib = hay[i + 1] ? i + 1 : i; for (let k = 0; k < p; k++) w[k] = W[ia * p + k] * (1 - u) + W[ib * p + k] * u;
    lpcDe(w, p, a);
    const gd = (hay[i] ? G[i] : -120) * (1 - u) + (hay[i + 1] ? G[i + 1] : -120) * u, vB = V[ia] * (1 - u) + V[ib] * u > 0.5 ? 1 : 0, T = SR * s / z.f0(t + P.T0), amp = Math.sqrt(T);
    const gB = gd < -90 ? 0 : Math.pow(10, gd / 20) / Math.sqrt(potencia(a, p, vB ? 2 * Math.PI / T : 0.03));
    for (let j = 0; j < paso && n + j < M; j++) {
      const m = n + j, zz = (j + 1) / paso, g = gA + (gB - gA) * zz, v = vA + (vB - vA) * Math.min(1, zz * 2); fase += 1 / T;
      if (fase >= 1) { fase -= 1; const q = Math.max(0, Math.min(FASES - 1, Math.floor((1 - Math.min(1, fase * T)) * FASES))); for (let k = 0; k < TAPS; k++) ex[m + k] += SINC[q * TAPS + k] * amp; }
      lP += kL * (ex[m] - lP); const r = (azar() + azar() + azar() - 1.5) * 2; lN += kL * (r - lN);
      let o = (v * (0.72 * lP + 0.28 * ex[m] + aire * (r - lN)) + (1 - v) * r) * g;
      for (let k = 0; k < p; k++) o -= a[k] * mem[k]; for (let k = p - 1; k > 0; k--) mem[k] = mem[k - 1]; mem[0] = o; y[m] = o;
    }
    gA = gB; vA = vB;
  }
  const off = Math.round((P.T0 + (z.ret || 0)) * SR), L = Math.floor(M / s) - 4, [oL, oR] = out;
  for (let k = 0; k < L; k++) { const d = k + off; if (d < 0 || d >= oL.length) continue; const x = k * s, i = Math.floor(x), u = x - i, y0 = i ? y[i - 1] : 0, y1 = y[i], y2 = y[i + 1], y3 = y[i + 2], v = y1 + 0.5 * u * (y2 - y0 + u * (2 * y0 - 5 * y1 + 4 * y2 - y3 + u * (3 * (y1 - y2) + y3 - y0))); oL[d] += z.gl * v; oR[d] += z.gr * v; }
}
/* ---------- 2. Del texto a las sílabas que se cantan: reglas del español (y lo justo de catalán, gallego, vasco y asturiano para los nombres de los pueblos). */
const FUERTE = 'aeo', sinTilde = (s) => s.normalize('NFD').replace(/[\u0300-\u0302\u0308]/g, '').normalize('NFC');
const ATONAS = new Set('de del la las el los lo y i e en da do dos das a al o os as els les es sa na d l n s san sant santa santo son que se con por para su sus mi'.split(' '));
const NUM_T = ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez'];
function regionDe(c, n) {                         // cómo se lee: es · cat · gal · eus · ast (por la provincia y por cómo está escrito)
  const p = String(c || '').slice(0, 2), x = n.toLowerCase();
  if (['08', '17', '25', '43', '07'].includes(p)) return 'cat';
  if (['03', '12', '46', '22', '44'].includes(p) && /[àèòç·]|ny|tx|tg|tj|l·l|^l'|^el |^els |^les |\bsant\b|\bvila|\bd'|ss|ig\b/.test(x)) return 'cat';
  if (['01', '20', '48', '31'].includes(p)) return /tx|tz|ts|k|[aeiou]i[aeiou]|rr?iz|^z|oi\b/.test(x) && !/[cvñ]|qu/.test(x) ? 'eus' : (p === '31' || /[cv]|qu/.test(x) ? 'es' : 'eus');
  if (['15', '27', '32', '36'].includes(p)) return 'gal';
  return p === '33' ? 'ast' : 'es';
}
function sonidos(w, r) {                          // una palabra (minúsculas) → [{ v, ac } | { c }]
  const S = [], L = w.length, V = (ch) => ch && 'aeiouáéíóúàèìòùïü'.includes(ch), ei = (ch) => ch && 'eiéíèìï'.includes(ch), C = (...x) => x.forEach((c) => S.push({ c }));
  const cat = r === 'cat', eus = r === 'eus', sh = cat || eus || r === 'gal' || r === 'ast';
  for (let i = 0; i < L; i++) {
    const a = w[i], b = w[i + 1] || '', d = w[i + 2] || '', an = w[i - 1] || '';
    if ('áéíóúàèòìù'.includes(a)) { S.push({ v: sinTilde(a), ac: true }); continue; }
    if (a === 'ï') { S.push({ v: 'i', hi: true }); continue; }
    if (a === 'ü') { S.push({ v: 'u', hi: !(an === 'g' || an === 'q') }); continue; }
    if ('aeo'.includes(a)) { S.push({ v: a }); continue; }
    if (a === 'i') { if (sh && V(an) && V(b) && !'iíuú'.includes(b)) { C('y'); continue; } if (cat && V(an) && b === 'x') { C('S'); i++; continue; } if (cat && V(an) && b === 'g' && i + 2 === L) { C('c'); i++; continue; } S.push({ v: 'i' }); continue; }
    if (a === 'u') { S.push({ v: 'u' }); continue; }
    if (a === 'y') { if (V(b) && !(cat && an === 'n')) C('y'); else S.push({ v: 'i', gl: V(an) }); continue; }
    if (a === 'c') { if (b === 'h') { C('c'); i++; } else C(ei(b) ? (cat || eus ? 's' : 'z') : 'k'); continue; }
    if (a === 'ç') { C('s'); continue; }
    if (a === 'z') { C(cat || eus ? 's' : 'z'); continue; }
    if (a === 'q') { C('k'); if (b === 'u' && ei(d)) i++; continue; }
    if (a === 'g') { if (b === 'u' && ei(d)) { C('g'); i++; } else if (ei(b)) C(cat ? 'y' : eus ? 'g' : 'x'); else if (cat && b === 'n' && 0) C('n'); else C('g'); continue; }
    if (a === 'j') { C(cat || eus ? 'y' : 'x'); continue; }
    if (a === 'l') { if (b === 'l') { i++; C(i + 1 >= L || !V(w[i + 1]) ? 'l' : 'y'); } else if (b === '·') { i += 2; C('l'); } else C('l'); continue; }
    if (a === 'n') { if (b === 'y' && cat) { i++; C(i + 1 >= L || !V(w[i + 1]) ? 'n' : 'N'); } else if (b === 'h' && r === 'gal') { i++; C('N'); } else C('n'); continue; }
    if (a === 'ñ') { C('N'); continue; }
    if (a === 'r') { if (b === 'r') { i++; C('R'); } else C(!an || 'nls'.includes(an) ? 'R' : 'r'); continue; }
    if (a === 's') { if (b === 's') i++; C('s'); continue; }
    if (a === 't') { if (b === 'x') { i++; C('c'); } else if (b === 'z' || (b === 's' && eus)) { i++; C(i + 1 >= L || !V(w[i + 1]) ? 's' : 'c'); } else if (cat && (b === 'g' || b === 'j') && V(d)) { i++; C('y'); } else if (b === 't') { i++; C('t'); } else C('t'); continue; }
    if (a === 'x') { if (!V(b)) C('s'); else if (sh || !an || !V(an)) C('S'); else C('k', 's'); continue; }
    if (a === 'v' || a === 'b') { C('b'); continue; }
    if (a === 'w') { S.push({ v: 'u', gl: true }); continue; }
    if (a === 'p') { if (b === 'h') { i++; C('f'); } else C('p'); continue; }
    if (a === 'k') { C('k'); if (b === 'k') i++; continue; }
    if ('dfmpt'.includes(a)) { C(a); if (b === a) i++; continue; }
    if (a === 'h') continue;
  }
  return S;
}
const ATAQUE = new Set(['pl', 'pr', 'bl', 'br', 'tr', 'dr', 'kl', 'kr', 'gl', 'gr', 'fl', 'fr']);
function silabas(w, r) {                          // una palabra → { s: [{ on, gl, v, h, co }], t: cuál es la tónica }
  const S = sonidos(w, r), N = [], n = S.length; if (!S.some((x) => x.v)) return { s: [], t: 0 };
  // núcleos: vocal fuerte (o débil con tilde) sola; las débiles se pegan a la fuerte de al lado
  let i = 0; let co = [];
  while (i < n) {
    if (S[i].c) { co.push(S[i].c); i++; continue; }
    let j = i; while (j < n && S[j].v) j++;
    const g = S.slice(i, j); let k = 0;                 // un grupo de vocales seguidas
    while (k < g.length) {
      const a = g[k], b = g[k + 1], c = g[k + 2], deb = (x) => x && 'iu'.includes(x.v) && !x.ac && !x.hi; let nu;
      if (deb(a) && b && !b.hi && (!deb(b) || (a.v !== b.v))) { if (deb(c) && !deb(b)) { nu = { gl: a.v, v: b.v, h: c.v, ac: b.ac }; k += 3; } else { nu = deb(b) ? { gl: a.v, v: b.v, h: '', ac: false } : { gl: a.v, v: b.v, h: '', ac: b.ac }; k += 2; } }
      else if (!deb(a) && deb(b) && !(c && !deb(c) && g.length > k + 2)) { nu = { gl: '', v: a.v, h: b.v, ac: a.ac }; k += 2; }
      else { nu = { gl: '', v: a.v, h: '', ac: a.ac }; k++; }
      N.push({ pre: co, ...nu, hi: a.hi }); co = [];
    }
    i = j;
  }
  // reparte las consonantes de en medio
  const s = N.map((x) => ({ on: [], gl: x.gl, v: x.v, h: x.h, co: [], ac: x.ac }));
  N.forEach((x, q) => { const c = x.pre; if (!q) { s[0].on = c.length > 2 ? c.slice(-2) : c.length === 2 && !ATAQUE.has(c.join('')) ? c.slice(-1) : c; return; }
    let m = c.length <= 1 ? c.length : ATAQUE.has(c.slice(-2).join('')) ? 2 : 1; s[q].on = c.slice(c.length - m); s[q - 1].co = c.slice(0, c.length - m); });
  s[s.length - 1].co = co;
  for (const x of s) if (x.co.length > 2) x.co = x.co.slice(0, 2);
  let t = s.findIndex((x) => x.ac);
  if (t < 0) { const u = w[w.length - 1], vs = /[aeiou]$|[aeiou]s$|[aeiou]n$|[aeo][iu]s$/.test(w) && !(r === 'eus' && /n$/.test(w)) && !/y$/.test(w), ul = s[s.length - 1];
    const dip = /[aeo][iu]s?$/.test(w); t = vs && !(dip && s.length > 1 && r !== 'es' && /[aeo][iu]$/.test(w)) ? Math.max(0, s.length - 2) : s.length - 1;
    if (r === 'cat' && /[aeo]?i[ae]s?$|u[ae]s?$/.test(w) && ul.gl && !/[gq]u[ae]s?$/.test(w)) { ul.gl && s.splice(s.length - 1, 1, { on: ul.on, gl: '', v: ul.gl, h: '', co: [] }, { on: [], gl: '', v: ul.v, h: '', co: ul.co }); t = s.length - 2; } }
  return { s, t };
}
function cantable(n) {                            // el nombre que se canta: sin paréntesis, una sola de las dos formas y sin números
  let x = n.replace(/\s*\([^)]*\)/g, '').replace(/["«»]/g, '').replace(/’/g, "'").trim();
  if (x.includes('/')) { const rara = (s) => (s.match(/tx|tz|ts|k|x|ç|[àèò]|l·l|ny|ll\b|[^aeiouáéíóúnlrsdzyj\s)]\b|b[iu]tz|\bsant\b|\bl'|\bels?\b|aia\b|oi\b/gi) || []).length; const v = x.split('/').map((s) => s.trim()).filter(Boolean); x = v.reduce((a, b) => (rara(b) < rara(a) ? b : a)); }
  x = x.replace(/(\d+)\s*[ºª.]?(?:er)?/g, (m, d) => (+d <= 10 ? ' ' + NUM_T[+d] : ' ')).split(/([\s\-–]+)/).map((w) => (/^[B-DF-HJ-NP-TV-Z]\.?$/.test(w) ? { B: 'be', C: 'ce', D: 'de', F: 'efe', J: 'jota', S: 'ese' }[w[0]] || '' : w)).join('');
  return x.replace(/\s+/g, ' ').trim();
}
function palabras(txt, r) {                       // un texto → sílabas seguidas con su letra y si van acentuadas
  const out = [];
  for (const bruto of txt.split(/[\s\-–—,;.:¡!¿?«»"()]+/)) { if (!bruto) continue; const w = bruto.toLowerCase().replace(/^([ldnsm])'/, '$1').replace(/'/g, ''); if (/^[ldnsm]$/.test(w)) continue;
    const { s, t } = silabas(w, r), at = ATONAS.has(w); if (!s.length) continue; s.forEach((x, i) => out.push({ ...x, ac: i === t && !at, ton: i === t, w: bruto, i, n: s.length })); }
  return out;
}
function rimaDe(sil) {                            // desde la última vocal tónica: [tónica, última] y, para la consonante, los sonidos
  let t = sil.length - 1; while (t > 0 && !sil[t].ton) t--; const f = sil.slice(t), u = f[f.length - 1];
  const son = f.map((x, k) => (k ? (x.on || []).join('') + (x.gl || '') : '') + x.v + (x.h || '') + (x.co || []).join('')).join('');
  return { pre: t, aguda: f.length === 1, esdru: f.length > 2, v1: f[0].v, v2: f.length > 1 ? u.v : '', son };
}
/* ---------- 3. La letra. «_» marca la sinalefa (dos vocales en la misma nota). Cada línea de copla: 8 sílabas con la 7.ª acentuada (7 si es aguda).
   CLASES: rima asonante por las vocales del nombre (tónica + última; la «i» final cuenta como «e» y la «u», como «o»): [estribillos, remates de copla (3.ª y 4.ª línea)] */
const R1 = 'Con los gritos que pegamos,', R2 = 'Nos han tirado_un zapato', R3 = 'Se_ha despertado_el alcalde', R4 = 'El vecino del segundo', R5 = 'Las ovejas hacen cola', R6 = 'Con el gallo que soltamos,', R7 = 'Los pastores, al oírnos,', R8 = 'Hasta_el perro pide_ayuda', R9 = 'Los tres Reyes, al oírnos,', R10 = 'Un camello se desmaya';
const CLASES = {
  'a': [['que_es Navidad', 'que_hay mazapán', 'que vamos a cenar', 'que ya_hace falta sal'], [['Se_ha_apagado ya la_estrella', 'y_hasta tiembla_el mazapán'], [R9, 'se dan la vuelta_y se van'], ['La mula se_ha ido_al campo', 'y_el buey nos pide la paz'], [R4, 'ha llamado_a su mamá']]],
  'e': [['que_arde la sartén', 'que ya_está_el pastel', 'que quema_el café', 'que_hay que comer'], [[R1, 'se cae medio belén'], [R10, 'justo_encima del pastel'], [R2 + ',', 'dos naranjas y_un pastel'], ['San José se_ha_ido corriendo', 'y la mula va también']]],
  'i': [['que baila_un jabalí', 'que suena_un violín', 'que nadie va_a dormir', 'que nos oyen en Madrid'], [[R5, 'para marcharse de_aquí'], [R6, 'se_ha_escondido_un jabalí'], [R2 + ',', 'dos naranjas y_un patín']]],
  'o': [['que traen el jamón', 'que cae_un polvorón', 'que suena_el tambor', 'que quema_el arroz'], [[R3, 'y_ha salido_en camisón'], [R2 + ',', 'dos naranjas y_un jamón'], [R6, 'se_ha parado_hasta_el reloj']]],
  'u': [['que llega_el autobús', 'que se_ha_ido la luz', 'que_hay bocata de_atún'], [['Se_han fundido las bombillas', 'y se nos ha_ido la luz'], [R9, 'se vuelven en autobús']]],
  'aa': [['que suena la campana', 'que baila_hasta la vaca', 'que_hay patatas bravas', 'que vuela_una cabra'], [[R6, 'ya no quedan ni ventanas'], ['La mula dice que basta', 'y_el buey se tapa la cara'], [R2 + ',', 'dos naranjas y_una lata'], [R3, 'y_ha salido con la manta']]],
  'ae': [['que_hay chocolate', 'que_empieza_el baile', 'que traen calamares', 'que ya tengo hambre'], [['Nos han echado del bar', 'y cantamos en la calle'], [R2, 'y_un plato de calamares'], [R2 + ',', 'dos naranjas y_un tomate'], [R10, 'y_otro pide que nos callen']]],
  'ao': [['que se_escapa_el pavo', 'que canta_el gallo', 'que quema_el caldo', 'que_esto_es un milagro'], [[R3 + ':', 'nos ha tirado_un zapato'], [R6, 'se_ha desmayado_otro gallo'], [R1, 'se nos ha_escapado_el pavo'], ['El turrón se_ha puesto blando', 'y_el cordero se_ha_escapado']]],
  'ea': [['que_es la Nochebuena', 'que suena la pandereta', 'que_invita la_abuela', 'que vuela_una croqueta'], [[R1, 'se_ha_apagado_hasta la_estrella'], [R2, 'y_una fuente de croquetas'], ['Se_han escapado los niños', 'y_hasta_el perro de la_abuela'], [R1, 'nadie se_acaba la cena'], [R3, 'rodando por la_escalera'], [R7, 'han perdido las ovejas']]],
  'ee': [['que cae la nieve', 'que viene gente', 'que ya son las nueve', 'que quema la leche'], [[R1, 'ha_empezado_a caer nieve'], [R2 + ',', 'dos naranjas y_hasta_un mueble'], [R5, 'y se marcha ya la gente']]],
  'eo': [['que_invita_el abuelo', 'que traen un cordero', 'que ladra_el perro', 'que se_acaba_el queso'], [[R3, 'y_ha llamado_a los bomberos'], [R1, 'se_ha_asustado_hasta_el cordero'], [R7, 'se_esconden detrás del perro'], [R4, 'se_está tirando del pelo'], [R5, 'porque les da mucho miedo']]],
  'ia': [['que viene la familia', 'que canta la gallina', 'que vuela la tortilla', 'que_esto es alegría'], [[R3, 'y viene la policía'], [R2 + ',', 'dos naranjas y_una silla'], [R6, 'se desmaya la gallina'], [R5, 'para_irse con la familia']]],
  'ie': [['que suena_el timbre', 'que viene_un tigre', 'que_esto_es de chiste'], [[R4, 'no para de darle_al timbre'], [R1, 'se nos ha_escapado_un tigre']]],
  'io': [['que hace mucho frío', 'que viene_el vecino', 'que traen cochinillo', 'qué lío, qué lío'], [[R3, 'y_ha salido_en calzoncillos'], [R8, 'y se_ha mudado_un vecino'], [R4, 'nos ha tirado_el cocido'], ['La mula,_el buey y la_oveja', 'se_han tapado los oídos']]],
  'oa': [['que suena la zambomba', 'que baila la señora', 'que quema la sopa', 'que ya_es la hora'], [[R2, 'y también la lavadora'], [R4, 'ha pinchado la zambomba'], ['Hasta_el rey que trajo_el oro', 'nos tira con la corona'], [R2 + ',', 'dos naranjas y_una gorra']]],
  'oe': [['que hay bombones', 'que_esta_es la noche', 'que llegan los postres', 'que dan las doce'], [[R3, 'y se le cae_el bigote'], [R2, 'y tres kilos de melones'], [R4, 'no duerme ninguna noche'], [R7, 'se_esconden en una torre']]],
  'oo': [['que baila_un oso', 'que suena_el bombo', 'que se quema_el pollo', 'que canta_el loro'], [['Se_han tapado los oídos', 'la mula,_el perro y_un oso'], [R4, 'nos quiere pinchar el bombo'], [R1, 'se nos ha quemado_el pollo'], [R8, 'y se_ha mudado_hasta_el loro']]],
  'ua': [['que sale la luna', 'que_hay aceitunas', 'que suena la música', 'que_empieza la lluvia'], [[R5, 'para marcharse_a la luna'], [R2, 'y dos botes de_aceitunas'], [R8, 'y se mete_en la basura']]],
  'ue': [['que_hay muchos dulces', 'que_encienden las luces', 'que_arde la lumbre'], [[R1, 'se_han fundido ya las luces'], ['Hasta_el ángel del portal', 'se_ha_escondido_en una nube']]],
  'uo': [['que traen los churros', 'qué susto, qué susto', 'que canta_el burro'], [[R2, 'y_una docena de churros'], [R3, 'y se_ha caído del susto'], [R6, 'ha contestado_hasta_un burro']]],
};
// la segunda copla: lo que le pasó al pueblo en el juego (por día de catástrofe)
const DIAS_L = {
  1: ['Nos cayeron calcetines,', 'todos sucios y sin par,', 'y_aunque no quede ni_el pueblo', 'no nos pueden ni callar'],
  2: ['Nos pisó_un pie de gigante', 'con las uñas sin cortar,', 'y_aunque_estamos aplastados', 'no paramos de cantar'],
  3: ['Nos llovieron mil albóndigas', 'y_hasta_el cura repitió;', 'se cayó la_iglesia_entera,', 'pero nadie se quejó'],
  4: ['Llovió llanto de_argentinos', 'y se nos mojó_el turrón;', 'se fue_el pueblo río_abajo', 'con la mesa y_el jamón'],
  5: ['Nos cayeron cien escaños', 'que volaban sin control,', 'y_así_hay sitio para todos', 'en la cena del salón'],
  6: ['Vino_una_ola de cerveza', 'y nos quiso derribar;', 'no corrió ningún vecino:', '¡se quedaron a brindar!'],
  7: ['Nos tiraron bogavantes,', '¡con lo caros que_están ya!', 'Este_año la Nochebuena', 'sale gratis de verdad'],
  8: ['Nos cayeron rayos gordos', 'de cuadritos, al caer;', 'las gallinas ya_están listas:', 'vuelta_y vuelta,_y a comer'],
  9: ['La paella se_hizo grande', 'y_el pueblo se nos comió;', 'rebañó hasta la_iglesia', 'y ni_el plato nos dejó'],
  10: ['Vino la chancla de madre', 'volando sin avisar,', 'y gritaba por los aires:', '«¡Como vaya yo, verás!»'],
  11: ['Juntaron las siete bolas', 'y_un dragón nos arrasó;', 'le pedimos un deseo', 'y nos trajo polvorón'],
  12: ['Un mago sin un me gusta', 'nos borró con su poder;', 'si nos das un corazón,', 'igual podemos volver'],
  13: ['Nos mordieron unos zombis', 'con hambre de capital;', 'desde_entonces somos lentos,', 'pero no cantamos mal'],
  14: ['Se cayeron hacia_arriba', 'las casas con su balcón;', 'si ves una por el cielo,', '¡nos la bajas, por favor!'],
  15: ['Explotó la croquetera', 'y_el pueblo quedó_empanado;', 'por dentro somos cremosos', 'y por fuera, bien dorados'],
  16: ['Vinieron unas palomas', 'grandes como_un autobús;', 'lo que cayó de los cielos', 'nos dejó sin ver la luz'],
  17: ['Nos tiraron un cocido', 'con su tocino_y su col;', 'flotamos entre garbanzos', 'y nos queda buen sabor'],
  18: ['Nos cayeron muchos pulpos', 'abrazando sin parar;', 'les pusimos pimentón', 'y nos fuimos a cenar'],
  19: ['Nos pisó_un señor gigante', 'que pasaba por aquí;', 'le dijimos: «¡mira_el suelo!»,', 'y nos dijo: «¿dónde,_ahí?»'],
  20: ['Alguien pisó lo fregado', 'y mil madres, a la vez,', 'lanzaron todas las chanclas:', '¡no quedó nada de pie!'],
  21: ['Volvieron los dinosaurios', 'con hambre de mucho_atrás;', 'se comieron hasta_el bombo', '¡y nos piden otro más!'],
};
const ICO_L = { 1: '🧦', 2: '🦶', 3: '🧆', 4: '😢', 5: '🪑', 6: '🍺', 7: '🦞', 8: '⚡', 9: '🥘', 10: '🩴', 11: '🐉', 12: '🧙', 13: '🧟', 14: '🏠', 15: '💥', 16: '🐦', 17: '🍲', 18: '🐙', 19: '🦶', 20: '🩴', 21: '🦖' };   // lo que llueve en esa copla (el 14, hacia arriba)
const OTRAS_L = [['Se nos ha caído_el pueblo', 'y salvamos el turrón:', 'lo primero_es lo primero', 'en toda demolición'], ['Nos tiraron medio pueblo,', 'pero queda_un buen rincón', 'donde caben la zambomba,', 'la_abuela_y el polvorón']];
const ENPIE_L = [['Ya_han caído casi todos', 'y nosotros, aquí_en pie:', 'ni calcetines ni zombis', 'nos han roto_este belén'], ['Cada día cae_alguno', 'y seguimos sin caer;', 'si nos toca_en Nochevieja,', '¡que nos dejen ya comer!']];
const GANA_L = [['Cayeron todos los pueblos', 'y quedamos los de_aquí:', 'cantamos hasta las doce', '¡y nos tienen que_aplaudir!']];
const VIVA = ['vivan los de', 'que viva', 'viva', 'viva', 'viva', 'viva', 'viva', ''];              // según las sílabas del nombre antes de la acentuada
const QUIEN = [['¿Quién canta tan mal, tan mal?', 'Los vecinos, los de'], ['¿Quién canta tan mal, tan mal?', 'Los vecinos de'], ['¿Quién canta tan mal, tan mal?', 'La gente de'], ['¿Quién canta tan mal, tan mal?', 'Son los de'], ['¿Quién canta tan mal, tan mal?', 'Los de'], ['¿Dónde cantan mal, mal, mal?', 'En'], ['¿Quién canta tan mal, tan mal?', '']];
/* ---------- 4. La canción: «La Marimorena» (popular, sin autor) con la letra del pueblo, quién canta cada línea y el acompañamiento. */
const K = 0.214;                                    // lo que dura una corchea (♩ = 140)
const GR = { D: 0, R: 2, M: 4, F: 5, S: 7, L: 9, T: 11, d: 12, r: 14, m: 16, f: 17 }, TERCERA = { 0: 4, 2: 5, 4: 7, 5: 9, 7: 11, 9: 12, 11: 14, 12: 16, 14: 17, 16: 19, 17: 21 };   // grados (Do Re Mi Fa Sol La si do' re' mi' fa') y la tercera de arriba
const COPLA = ['SddddTrd', 'LTdrdTLS', 'SdTLTLSS', 'LSSSFMRD'];       // las cuatro líneas de la copla: dos notas antes del compás, cuatro, la acentuada y la débil
// g: el volumen cantando solo; c: a coro, donde lleva la voz el abuelo y los demás van por detrás (si no, se pisan y el nombre del pueblo no se entiende)
const VOZ = [{ q: 'abuelo', doM: 45, s: 0.98, g: 0.21, c: 0.16, pan: -0.14, ret: 0 }, { q: 'abuela', doM: 57, s: 1.15, g: 0.145, c: 0.04, pan: 0.35, ret: 0.008 }, { q: 'niña', doM: 57, s: 1.3, g: 0.12, c: 0.035, pan: -0.5, ret: 0.014 }, { q: 'oveja', doM: 57, s: 1.08, g: 0.08, c: 0.08, pan: 0.6, ret: 0 }];
const TODOS_C = [0, 1, 2], ABRE = { i: 0, u: 1, e: 2, o: 3, a: 4 };                  // en una sinalefa manda la vocal más abierta («que_arde» → «quiár…»)
function silabasDe(partes) {                        // [[texto, región]…] → sílabas con la palabra de la pantalla a la que pertenecen (tok) · «_» une dos vocales en una nota
  const out = [], pal = []; let tok = -1;
  for (const [txt, r] of partes) for (const w of txt.split(/\s+/)) { if (!w) continue;
    w.split('_').forEach((x, i) => { tok++; pal.push(x); const S = palabras(x, r); S.forEach((y, k) => {
      if (i && !k && out.length) { const a = out[out.length - 1]; if (a.v === y.v && !y.gl) a.h = y.h; else if (!a.gl && !a.h && !y.gl && ABRE[y.v] > ABRE[a.v]) { a.gl = a.v; a.v = y.v; a.h = y.h; } else a.h = y.gl || y.v; a.co = y.co; a.ac = a.ac || y.ac; a.ton = y.ton || a.ton; a.tok2 = tok; return; }   // sinalefa
      out.push({ ...y, on: y.on.slice(), co: y.co.slice(), tok, k, kn: S.length }); }); }); }
  return { S: out, pal };
}
function suaviza(S) { let ant = null;              // b, d y g entre vocales (o tras s, r…) suenan suaves; tras una pausa o una nasal, fuertes
  for (const x of S) { const o = x.on[0]; if (o && 'bdg'.includes(o)) { const c = ant ? (ant.co.length ? ant.co[ant.co.length - 1] : 'V') : ''; if (ant && !'nmN'.includes(c) && !(o === 'd' && c === 'l')) x.on[0] = { b: 'B', d: 'D', g: 'G' }[o]; } x.co = x.co.map((c) => ({ b: 'B', d: 'D', g: 'G' }[c] || c)); ant = x.fin ? null : x; } return S; }
function linea(S, notas, inicio, acento, dur) {     // reparte una línea: la tónica de la última palabra cae en la corchea «acento»; si el nombre es largo, las notas de antes se parten
  let t = S.length - 1; while (t > 0 && !S[t].ton) t--; const ev = [], hue = acento - inicio, pre = notas.slice(0, -2), nS = GR[notas[notas.length - 2]], nD = GR[notas[notas.length - 1]], pos = [];
  if (t <= hue) for (let k = 0; k < t; k++) pos.push([acento - t + k, 1]);
  else { const par = new Array(hue).fill(1); for (let ex = t - hue, k = 0; ex > 0; k = (k + 1) % hue) { par[k]++; ex--; } par.forEach((q, k) => { for (let j = 0; j < q; j++) pos.push([inicio + k + j / q, 1 / q]); }); }
  for (let k = 0; k < t; k++) ev.push({ ...S[k], x: pos[k][0], d: pos[k][1], n: [[0, GR[pre[Math.max(0, Math.min(pre.length - 1, Math.floor(pos[k][0] - inicio)))]]]] });
  const post = S.length - 1 - t;
  if (!post) ev.push({ ...S[t], x: acento, d: dur * 2, n: nS === nD ? [[0, nS]] : [[0, nS], [dur, nD]], fin: true });
  else { ev.push({ ...S[t], x: acento, d: dur, n: [[0, nS]] }); for (let k = 0; k < post; k++) ev.push({ ...S[t + 1 + k], x: acento + dur + k * dur / post, d: dur / post, n: [[0, nD]], fin: k === post - 1 }); }
  return ev;
}
const preDe = (S) => { let t = S.length - 1; while (t > 0 && !S[t].ton) t--; return t; };
const vRima = (v) => (v === 'i' ? 'e' : v === 'u' ? 'o' : v);
function parecido(a, b) { let n = 0; while (n < a.length && n < b.length && a[a.length - 1 - n] === b[b.length - 1 - n]) n++; return n; }   // cuántos sonidos del final comparten (de rima asonante a consonante)
function elige(L, son, h, de) { let m = [], top = -1; L.forEach((x) => { const s = parecido(rimaDe(silabasDe([[de(x), 'es']]).S).son, son); if (s > top) { top = s; m = [x]; } else if (s === top) m.push(x); }); return m[h % m.length]; }
function corto(n, r) { let x = cantable(n); const sil = (y) => silabasDe([[y, r]]).S.length; while (sil(x) > 11) { const c = x.replace(/(?:\s*,\s*|\s+(?:de la|de los|de las|de el|del|dels|de|da|do|y|i|e)\s+|\s*[-–]\s*|\s+)(?:(?!\s+(?:de|del|dels|da|do|y|i|e)\s)[^,\-–])*$/i, ''); if (!c || c === x) break; x = c; } return x || n; }
/* la letra entera de un pueblo. o: { n: nombre, c: código, caso: 'cayo' | 'enpie' | 'gana', dia, para: a quién se le dedica (opcional) } */
function letraDe(o) {
  const r = regionDe(o.c, o.n), N = corto(o.n, r), SN = silabasDe([[N, r]]).S; if (!SN.length) return letraDe({ ...o, n: 'mi pueblo', c: '' });
  const R = rimaDe(SN), pre = preDe(SN), cl = R.v1 + (R.v2 ? vRima(R.v2) : ''), [est, rem] = CLASES[cl] || CLASES.ea; let h = 7; for (const ch of String(o.c) + o.n) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const ult = (x) => x.split(/[\s_]+/).pop(), [l3, l4] = elige(rem, R.son, h >>> 3, (x) => x[1]), E = elige(est.filter((x) => ult(x) !== ult(l4)), R.son, h, (x) => x), q = QUIEN[Math.min(6, pre)], viva = VIVA[Math.min(7, pre)];
  const c2 = o.caso === 'gana' ? GANA_L[0] : o.caso === 'enpie' ? ENPIE_L[h % 2] : DIAS_L[o.dia] || OTRAS_L[h % 2], F = (o.para || '').trim() || N;
  return { r, N, cl, h, est: [['Ande, ande, ande,', viva, N], ['ande, ande, ande,', E]], c1: [[q[0]], [q[1], N], [l3], [l4]], c2, fin: ['¡Feliz Navidad,', F + '!'], finR: o.para ? 'es' : r };
}
function cancion(o) {                               // la letra → lo que canta cada uno y a qué hora, y las líneas para la pantalla
  const L = letraDe(o), V = [[], [], [], []], lineas = [], may = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const mete = (partes, notas, x0, ini, ac, dur, quien, sec, o2 = {}) => { const { S, pal } = silabasDe(partes), ev = linea(S, notas, ini, ac, dur).map((e) => ({ ...e, x: e.x + x0 })); guarda(ev, pal, quien, sec, o2); };
  const guarda = (ev, pal, quien, sec, o2) => { suaviza(ev); for (const e of ev) { e.t = e.x * K; e.dt = e.d * K; } const ln = { t0: ev[0].t, t1: ev[ev.length - 1].t + ev[ev.length - 1].dt, pal: pal.slice(), ev, quien, sec }; pal[0] = may(pal[0]); lineas.push(ln); for (const k of quien) V[k].push({ ev, ter: o2.ter === k, sola: quien.length === 1 }); };
  const corre = (e, n) => ({ tok: e.tok + n, tok2: e.tok2 == null ? undefined : e.tok2 + n });
  const est = (x0, a, b, quien, sec, o2) => {      // el estribillo: «Ande, ande, ande, …» dos veces
    for (const [j, [txt, notas, cola]] of [[a, 'DDDRMM', 'SSSSFR'], [b, 'FFMFSL', 'SFMMRD']].entries()) {
      const A = silabasDe([[txt[0], 'es']]), ev1 = A.S.map((s, k) => ({ ...s, x: x0 + 16 * j + k, d: 1, n: [[0, GR[notas[k]]]] }));
      const B = silabasDe(txt.length > 2 ? [[txt[1], 'es'], [txt[2], L.r]] : [[txt[1], 'es']]), t = preDe(B.S), ev2 = linea(B.S, cola, t > 4 ? 6 : 12 - t, 12, 2).map((e) => ({ ...e, x: e.x + x0 + 16 * j, ...corre(e, A.pal.length) }));
      if (t <= 4) ev2.slice(0, t).forEach((e, k) => { e.n = [[0, GR[cola[4 - t + k]]]]; });
      guarda(ev1.concat(ev2), A.pal.concat(B.pal), quien, sec, o2); } };
  let x = 8; est(x, L.est[0], L.est[1], TODOS_C, 'estribillo', {}); x += 32 + 4;
  const q1 = [[1], TODOS_C, [0], TODOS_C], q2 = [[0], [0, 2], [1], TODOS_C];
  L.c1.forEach((p, k) => mete(p.length > 1 ? [[p[0], 'es'], [p[1], L.r]] : [[p[0], 'es']], COPLA[k], x + 8 * k, -2, 4, 1, q1[k], 'copla1')); const xc2 = x + 32 + 4;
  L.c2.forEach((t, k) => mete([[t, 'es']], COPLA[k], xc2 + 8 * k, -2, 4, 1, q2[k], 'copla2')); x = xc2 + 32;
  est(x, L.est[0], ['ande, ande, ande,', 'que_es la Nochebuena'], TODOS_C, 'final', { ter: 2 }); x += 32;
  const F0 = silabasDe([[L.fin[0], 'es']]), F1 = silabasDe([[L.fin[1], L.finR]]), t = preDe(F1.S), ac = t > 4 ? 12 : 8;
  const e0 = F0.S.map((s, k) => ({ ...s, x: x + k, d: k === 4 ? 2 : 1, n: [[0, GR['SSLTd'[k]]]] })), e1 = linea(F1.S, 'SSLLTTdd', Math.max(6, ac - Math.max(2, t)), ac, 3).map((e) => ({ ...e, x: e.x + x, ...corre(e, F0.pal.length) }));
  guarda(e0.concat(e1), F0.pal.concat(F1.pal), TODOS_C, 'feliz', { ter: 2 });
  const xf = x + ac, dur = (xf + 8) * K + 1.5, be = (xx, d) => ({ on: ['b'], gl: '', v: 'e', h: '', co: [], ton: true, x: xx, d, t: xx * K, dt: d * K, n: [[0, 9]], fin: true });
  const beee = [be(41.1, 2.2), be(xf + 6.6, 3.4)]; V[3].push({ ev: [beee[0]] }, { ev: [beee[1]] });
  return { L, V, lineas, dur, xc1: 44, xc2, xe2: xc2 + 32, xfin: x, xf, beee };
}
function curvaF0(ev, T1, doM, z, ter) {             // la nota de cada momento: ligada de una a otra, con vibrato al sostener y una pizca de deriva
  const N = Math.ceil(T1 / CU) + 2, c = new Float32Array(N), f = new Float32Array(N), g = []; let sg = 0; for (let k = -6; k <= 6; k++) { const v = Math.exp(-k * k / 12); g.push(v); sg += v; }
  for (const e of ev) for (let k = 0; k < e.n.length; k++) { const a = Math.max(0, Math.round((e.t + e.n[k][0] * K) / CU)), b = k + 1 < e.n.length ? Math.round((e.t + e.n[k + 1][0] * K) / CU) : N, v = doM + (ter ? TERCERA[e.n[k][1]] : e.n[k][1]); for (let i = a; i < b && i < N; i++) c[i] = v; }
  const p0 = Math.max(0, Math.round(ev[0].t / CU)); for (let i = 0; i < p0 && i < N; i++) c[i] = c[Math.min(N - 1, p0)];
  let q = -1; const rv = z.vr || 5.6, av = z.va == null ? 0.2 : z.va;
  for (let i = 0; i < N; i++) { let v = 0; for (let k = -6; k <= 6; k++) v += g[k + 6] * c[Math.max(0, Math.min(N - 1, i + k + 1))]; const t = i * CU; while (q + 1 < ev.length && ev[q + 1].t <= t) q++; const dt = q >= 0 ? t - ev[q].t : 0;
    f[i] = 440 * Math.pow(2, (v / sg + av * Math.max(0, Math.min(1, (dt - 0.12) / 0.15)) * Math.sin(2 * Math.PI * rv * t + z.s * 5) + 0.06 * Math.sin(2 * Math.PI * 1.3 * t + z.s * 9) - 69) / 12); }
  return (t) => { const x = Math.max(0, Math.min(N - 2, t / CU)), i = Math.floor(x); return f[i] + (f[i + 1] - f[i]) * (x - i); };
}
// ----- el acompañamiento: cada sonido se hace una vez y se copia donde toca
function suma(out, x, t, g, pan) { const i0 = Math.round(t * SR), gl = g * Math.cos((pan + 1) * Math.PI / 4), gr = g * Math.sin((pan + 1) * Math.PI / 4), [L, R] = out; for (let i = 0; i < x.length; i++) { const d = i0 + i; if (d < 0 || d >= L.length) continue; L[d] += gl * x[i]; R[d] += gr * x[i]; } }
function hazPua(midi, dur, brillo) {                // una cuerda pulsada (guitarra, bajo)
  const f = 440 * Math.pow(2, (midi - 69) / 12), P = SR / f - 0.5, n = Math.floor(P), fr = P - n, d = new Float32Array(n + 1), M = Math.round(dur * SR), y = new Float32Array(M); let l = 0; for (let i = 0; i <= n; i++) { l += brillo * (azar() * 2 - 1 - l); d[i] = l; }
  let m = 0; for (let i = 0; i <= n; i++) m += d[i]; m /= n + 1; for (let i = 0; i <= n; i++) d[i] -= m; let j = 0, ant = 0; const per = Math.pow(0.001, 1 / (f * dur * 1.3));
  for (let i = 0; i < M; i++) { const a = d[j], b = d[(j + 1) % (n + 1)], v = a * fr + b * (1 - fr), o = per * 0.5 * (v + ant); ant = v; y[i] = v * Math.min(1, (M - i) / 400); d[j] = o; j = (j + 1) % (n + 1); } return y; }
function hazCampana(midi, dur) { const f = 440 * Math.pow(2, (midi - 69) / 12), M = Math.round(dur * SR), y = new Float32Array(M); for (const [r, a, d] of [[1, 1, 1], [2.76, 0.35, 0.45], [5.4, 0.16, 0.2]]) { if (f * r > 10000) continue; const w = 2 * Math.PI * f * r / SR; for (let i = 0; i < M; i++) y[i] += a * Math.sin(w * i) * Math.exp(-i / (SR * dur * 0.28 * d)); } for (let i = 0; i < 40 && i < M; i++) y[i] *= i / 40; return y; }
function hazPandereta(fuerte) { const M = Math.round((fuerte ? 0.2 : 0.11) * SR), y = new Float32Array(M), F = [5230, 6110, 7290, 8350, 9480].map((f) => [2 * Math.PI * f / SR, azar() * 6]); let a = 0, b = 0;
  for (let i = 0; i < M; i++) { const t = i / SR, r = azar() * 2 - 1, hp = r - a; a += 0.55 * (r - a); b += 0.5 * (hp - b); let s = (hp - b) * 0.5; for (const [w, f] of F) s += 0.16 * Math.sin(w * i + f) * (0.6 + 0.4 * Math.sin(i * 0.031 + f)); y[i] = s * (Math.exp(-t / (fuerte ? 0.045 : 0.022)) + (fuerte ? 0.5 * Math.exp(-Math.pow((t - 0.045) / 0.02, 2)) : 0)) + (fuerte ? 0.5 * Math.sin(2 * Math.PI * 190 * t) * Math.exp(-t / 0.03) : 0); } return y; }
function hazZambomba(sube) { const M = Math.round(0.19 * SR), y = new Float32Array(M); let f = 0, l1 = 0, l2 = 0; for (let i = 0; i < M; i++) { const u = i / M, hz = sube ? 78 + 46 * Math.sin(Math.PI * Math.min(1, u * 1.2) / 2) : 108 - 34 * u; f += hz / SR; const s = 2 * (f % 1) - 1 + 0.12 * (azar() * 2 - 1); l1 += 0.12 * (s - l1); l2 += 0.12 * (l1 - l2); y[i] = (l2 * 1.6 + 0.35 * (l1 - l2)) * Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.02)), 0.7); } return y; }
function hazBotella() { const M = Math.round(0.085 * SR), y = new Float32Array(M); let a = 0, b = 0, c = 0, d = 0; for (let i = 0; i < M; i++) { const pico = Math.pow(0.5 + 0.5 * Math.sin(2 * Math.PI * 165 * i / SR), 6), r = (azar() * 2 - 1) * pico; const w = 2 * Math.cos(2 * Math.PI * 3400 / SR) * 0.965, o = r + w * a - 0.931 * b; b = a; a = o; const w2 = 2 * Math.cos(2 * Math.PI * 5900 / SR) * 0.95, o2 = r + w2 * c - 0.9025 * d; d = c; c = o2; y[i] = (o + 0.8 * o2) * 0.18 * Math.sin(Math.PI * i / M); } return y; }
function hazPalma() { const M = Math.round(0.09 * SR), y = new Float32Array(M); let a = 0, b = 0; for (let i = 0; i < M; i++) { const t = i / SR, e = Math.exp(-t / 0.016) + 0.7 * Math.exp(-Math.abs(t - 0.011) / 0.004); const r = (azar() * 2 - 1) * e, o = r + 2 * Math.cos(2 * Math.PI * 1500 / SR) * 0.8 * a - 0.64 * b; b = a; a = o; y[i] = o * 0.4; } return y; }
const ACORDE = { C: [0, 4, 7], F: [5, 9, 12], G: [7, 11, 14] }, RAIZ = { C: [0, 7], F: [5, 0], G: [7, 2] };
function acompana(C, out) {
  const doM = 45, memo = {}, m = (k, f) => memo[k] || (memo[k] = f()), pua = (n, d, b) => m('p' + n + d, () => hazPua(n, d, b)), cam = (n, d) => m('c' + n, () => hazCampana(n, d));
  const pf = hazPandereta(true), pd = hazPandereta(false), zs = hazZambomba(true), zb = hazZambomba(false), bo = hazBotella(), pa = hazPalma(), T = (x) => x * K;
  const fin = C.xf, compases = [];                  // qué acorde va en cada pulso (2 corcheas)
  const pon = (x, txt) => txt.split('').forEach((a, k) => compases.push([x + 2 * k, a]));
  pon(0, 'CCCC'); pon(8, 'CCCCGGGGFFFFGGCC'); pon(40, 'CG'); pon(44, 'FFFFCCCCGGGGCGGC'); pon(76, 'CG'); pon(C.xc2, 'FFFFCCCCGGGGCGGC'); pon(C.xe2, 'CCCCGGGGFFFFGGCC'); pon(C.xfin, 'CGCC' + (fin - C.xfin > 8 ? 'GG' : ''));
  const est = (x) => (x >= 8 && x < 40) || x >= C.xe2, pausa = (x) => (x >= 40 && x < 43) || (x >= 76 && x < 79);
  for (const [x, a] of compases) { if (x >= fin) continue; const par = (x / 2) % 2 === 0, ac = ACORDE[a], bajo = doM + RAIZ[a][par ? 0 : 1];
    suma(out, pua(bajo, 0.5, 0.25), T(x), est(x) ? 0.3 : 0.24, 0);
    ac.forEach((n, k) => { suma(out, pua(doM + 12 + n, 0.42, 0.5), T(x + 1) + k * 0.008, est(x) ? 0.105 : 0.075, -0.45); if (!par) suma(out, pua(doM + 24 + n, 0.3, 0.6), T(x) + (2 - k) * 0.007, est(x) ? 0.06 : 0.035, 0.45); });
    if (!pausa(x)) { suma(out, par ? zs : zb, T(x), x < 8 ? 0.2 : est(x) ? 0.26 : 0.2, -0.15); if (par) suma(out, zb, T(x + 1), 0.1, -0.15); }
    suma(out, par ? pd : pf, T(x), par ? 0.11 : 0.2, 0.22); suma(out, pd, T(x + 1), 0.13, 0.22); if (est(x) || x < 8) suma(out, pd, T(x + 1.5), 0.08, 0.22);
    if (est(x)) { suma(out, bo, T(x), 0.2, 0.6); suma(out, bo, T(x + 1), 0.13, 0.6); suma(out, bo, T(x + 1.5), 0.16, 0.6); if (!par && x >= C.xe2) suma(out, pa, T(x), 0.5, -0.5); } }
  const toca = (x, n, g) => suma(out, cam(doM + 24 + n, 0.9), T(x), g, 0.3);
  [0, 4, 7, 12, 7, 4, 7, 12].forEach((n, k) => toca(k, n, 0.075));                                                       // la entrada, en campanitas
  for (const ln of C.lineas) if (ln.sec === 'estribillo' || ln.sec === 'final' || ln.sec === 'feliz') for (const e of ln.ev) if (e.d >= 0.9) toca(e.x, e.n[0][1], 0.045);   // en el estribillo doblan la melodía
  for (const x of [40, 76]) [7, 9, 11, 12].forEach((n, k) => toca(x + k * 0.5, n, 0.06));
  for (const x of [C.xc1, C.xc2]) for (let k = 0; k < 4; k++) toca(x + 8 * k + 4, [9, 4, 7, 0][k] + 12, 0.03);
  [0, 4, 7, 12, 16].forEach((n, k) => { toca(fin + k * 0.12, n + 0, 0.09); suma(out, pua(doM + n, 1.3, 0.5), T(fin) + k * 0.012, 0.16, -0.2); });
  suma(out, pf, T(fin), 0.3, 0.2); for (let k = 0; k < 14; k++) suma(out, pd, T(fin) + k * 0.06, 0.12 * (1 - k / 16), 0.2); suma(out, pa, T(fin), 0.6, 0); suma(out, zs, T(fin), 0.3, 0);
}
function eco(L, R, g) {                             // la reverberación de la plaza
  const n = L.length, r0 = new Float32Array(n), r1 = new Float32Array(n); for (const [o, dd, f0] of [[r0, 0, 1], [r1, 11, -1]]) {
    for (const d0 of [558, 594, 638, 678]) { const d = d0 + dd, b = new Float32Array(d); let j = 0, lp = 0; for (let i = 0; i < n; i++) { const x = b[j]; lp = x * 0.7 + lp * 0.3; b[j] = 0.5 * (L[i] + R[i]) + lp * 0.74; o[i] += x * 0.25; if (++j >= d) j = 0; } }
    for (const d0 of [278, 220]) { const d = d0 + dd, b = new Float32Array(d); let j = 0; for (let i = 0; i < n; i++) { const x = b[j], y = x - 0.5 * o[i]; b[j] = o[i] + 0.5 * y; o[i] = y; if (++j >= d) j = 0; } } }
  for (let i = 0; i < n; i++) { L[i] += g * r0[i]; R[i] += g * r1[i]; }
}
/* la canción entera, en dos canales a SR. «pausa» (opcional) deja respirar a la página entre trozo y trozo */
async function suenaTodo(B, C, pausa, solo) {
  semilla = 12345; const n = Math.ceil(C.dur * SR), voz = [new Float32Array(n), new Float32Array(n)], mus = [new Float32Array(n), new Float32Array(n)], P = new Map();
  for (let k = 0; k < 4; k++) { const z = VOZ[k]; for (const { ev, ter, sola } of C.V[k]) {
    const a = ev[0].t - 0.15, b = ev[ev.length - 1].t + ev[ev.length - 1].dt + 0.2, ev2 = ev.map((e) => ({ ...e, d: e.dt })), id = ev; let p = P.get(id); if (!p) { p = pista(B, ev2, a, b); P.set(id, p); }
    const g = sola ? z.g : z.c * (ter ? 0.75 : 1), al = k === 3;
    canta(p, { s: z.s, f0: curvaF0(ev, b + 0.1, z.doM, al ? { vr: 8.5, va: 0.9, s: z.s } : z, ter), gl: g * Math.cos((z.pan + 1) * Math.PI / 4) * 1.41, gr: g * Math.sin((z.pan + 1) * Math.PI / 4) * 1.41, ret: z.ret }, voz);
    if (pausa) await pausa(); } }
  if (solo) return voz; acompana(C, mus); if (pausa) await pausa();
  const [L, R] = voz; for (let i = 0; i < n; i++) { L[i] += mus[0][i]; R[i] += mus[1][i]; }
  eco(L, R, 0.2); if (pausa) await pausa();
  const G = 1.07; let env = 0; for (let i = 0; i < n; i++) { const pk = Math.max(Math.abs(L[i]), Math.abs(R[i])) * G; env = pk > env ? env + 0.35 * (pk - env) : env * 0.9996; const g = G * (env > 0.8 ? 0.8 / env : 1), f = Math.min(1, (n - i) / (0.5 * SR)); L[i] = Math.tanh(L[i] * g) * f; R[i] = Math.tanh(R[i] * g) * f; }   // volumen, con limitador
  return [L, R];
}
/* ---------- 5. La escena, en un lienzo de 720 × 1280 (9:16). Todo sale de la hora de la canción (pinta(g, M, t)): se puede pintar cualquier instante.
   Lo importante va entre y = 60 y y = 985: abajo del todo, TikTok e Instagram ponen su texto. */
const W = 720, H = 1280, TINTA = '#0b1736', PI2 = Math.PI * 2;
const letraF = (px, peso) => (peso || 900) + ' ' + px + 'px Montserrat, sans-serif';
const caja = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
const bola = (g, x, y, r, col, l) => { g.beginPath(); g.arc(x, y, r, 0, PI2); g.fillStyle = col; g.fill(); if (l) borde(g, l); };
const huevo = (g, x, y, a, b, col, l, gi) => { g.beginPath(); g.ellipse(x, y, a, b, gi || 0, 0, PI2); g.fillStyle = col; g.fill(); if (l) borde(g, l); };
const borde = (g, l, col) => { g.lineWidth = l; g.strokeStyle = col || TINTA; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(); };
function pon(g, s, x, y, px, col, o) { o = o || {}; g.font = letraF(px, o.peso); g.textAlign = o.al || 'center'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; if (o.borde) { g.lineWidth = o.borde; g.strokeStyle = TINTA; if (o.sombra) g.strokeText(s, x, y + o.sombra); g.strokeText(s, x, y); } g.fillStyle = col; g.fillText(s, x, y); }
const mide = (g, s, px, peso) => { g.font = letraF(px, peso); return g.measureText(s).width; };
function enLineas(g, s, max, f0, fmin, nmax) {      // un nombre en las líneas que hagan falta, con la letra más grande que quepa
  const P = s.replace(/\//g, '/ ').split(/ +/).filter(Boolean); let mejor = null;
  for (let n = 1; n <= Math.min(nmax, P.length); n++) { const prueba = (k, d, L) => { if (k === n - 1) { const M = L.concat(P.slice(d).join(' ').replace(/\/ /g, '/')), a = Math.max(...M.map((l) => mide(g, l, 100))), f = Math.min(f0 / (1 + (n - 1) * 0.34), max * 100 / a); if (!mejor || f > mejor.f + 1) mejor = { f, L: M }; return; } for (let e = d + 1; e <= P.length - (n - 1 - k); e++) prueba(k + 1, e, L.concat(P.slice(d, e).join(' ').replace(/\/ /g, '/'))); }; if (P.length <= 9 || n < 3) prueba(0, 0, []); }
  return [mejor.L, Math.max(fmin, Math.floor(mejor.f))];
}
function cartel(g, nombre, y, max, f0) {           // el cartel de entrada al pueblo, con nieve encima
  const [L, f] = enLineas(g, nombre.toLocaleUpperCase('es'), max - 90, f0, 22, 3), lh = f * 1.06, w = Math.min(max, Math.max(...L.map((l) => mide(g, l, f))) + 84), h = L.length * lh + 34, x = (W - w) / 2;
  g.fillStyle = TINTA; caja(g, x - 6, y + 4, w + 12, h + 10, 22); g.fill(); g.fillStyle = '#fff'; caja(g, x - 6, y - 6, w + 12, h + 12, 22); g.fill(); borde(g, 4);
  g.fillStyle = '#d90f1e'; caja(g, x, y, w, h, 17); g.fill(); g.fillStyle = '#fff'; caja(g, x + 11, y + 11, w - 22, h - 22, 9); g.fill();
  L.forEach((l, k) => pon(g, l, W / 2, y + 17 + k * lh + f * 0.89, f, '#101014'));
  g.beginPath(); g.moveTo(x - 10, y + 2); let q = x - 10; const s = [26, 40, 30, 46, 34]; for (let k = 0; q < x + w + 8; k++) { const a = Math.min(s[k % 5], x + w + 10 - q); g.quadraticCurveTo(q + a / 2, y + (k % 2 ? 15 : 9), q + a, y + 1); q += a; } g.lineTo(x + w + 6, y - 10); g.quadraticCurveTo(W / 2, y - 24, x - 6, y - 10); g.closePath(); g.fillStyle = '#fff'; g.fill(); borde(g, 3.5);
  return { x, y, w, h };
}
function casaP(g, x, y, w, h, col, tej, luz) {       // una casa del pueblo, de fondo
  g.fillStyle = col; g.beginPath(); g.rect(x, y - h, w, h); g.fill(); borde(g, 3.5); g.beginPath(); g.moveTo(x - 7, y - h); g.lineTo(x + w / 2, y - h - w * 0.5); g.lineTo(x + w + 7, y - h); g.closePath(); g.fillStyle = tej; g.fill(); borde(g, 3.5);
  g.beginPath(); g.moveTo(x - 9, y - h + 1); g.lineTo(x + w / 2, y - h - w * 0.5 - 4); g.lineTo(x + w + 9, y - h + 1); g.lineTo(x + w * 0.82, y - h - w * 0.1); g.quadraticCurveTo(x + w * 0.66, y - h - w * 0.1, x + w / 2, y - h - w * 0.3); g.quadraticCurveTo(x + w * 0.3, y - h - w * 0.08, x + w * 0.16, y - h - w * 0.1); g.closePath(); g.fillStyle = '#fff'; g.fill(); borde(g, 3);
  g.fillStyle = luz ? '#ffd43b' : '#241d7a'; for (const [a, b] of [[0.18, 0.2], [0.58, 0.2]]) { g.beginPath(); g.rect(x + w * a, y - h + h * b, w * 0.24, h * 0.3); g.fill(); borde(g, 2.5); }
}
function fondo(g, M) {                              // lo que no se mueve: cielo, montes, pueblo, la casita tal y como está en el mapa y la nieve
  const c = g.createLinearGradient(0, 0, 0, 640); c.addColorStop(0, '#0d0a38'); c.addColorStop(0.55, '#2b2794'); c.addColorStop(1, '#7a63f2'); g.fillStyle = c; g.fillRect(0, 0, W, H);
  let s = M.semilla; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  g.fillStyle = '#fff'; for (let k = 0; k < 90; k++) { g.globalAlpha = 0.25 + rnd() * 0.7; bola(g, rnd() * W, rnd() * 470, 1 + rnd() * 2.2, '#fff'); } g.globalAlpha = 1;
  bola(g, 674, 334, 58, 'rgba(255,243,196,.16)'); bola(g, 674, 334, 41, '#fff3c4', 4); bola(g, 660, 322, 8, '#eedb9c'); bola(g, 687, 345, 11, '#eedb9c'); bola(g, 683, 313, 5, '#eedb9c'); g.save(); g.translate(0, -62);
  for (const [x, w, h, col] of [[-60, 330, 190, '#4a3ac2'], [430, 380, 220, '#4a3ac2'], [170, 360, 150, '#3d31b8']]) { g.beginPath(); g.moveTo(x, 600); g.lineTo(x + w / 2, 600 - h); g.lineTo(x + w, 600); g.closePath(); g.fillStyle = col; g.fill(); borde(g, 4);
    g.beginPath(); g.moveTo(x + w / 2, 600 - h); g.lineTo(x + w * 0.62, 600 - h * 0.76); g.lineTo(x + w * 0.55, 600 - h * 0.69); g.lineTo(x + w * 0.5, 600 - h * 0.78); g.lineTo(x + w * 0.43, 600 - h * 0.68); g.lineTo(x + w * 0.38, 600 - h * 0.76); g.closePath(); g.fillStyle = '#fff'; g.fill(); borde(g, 3); }
  const P = ['#e9d3a5', '#f3dfb6', '#ffc9b0', '#cfe0ff', '#f7e7c4'], T = ['#b5432e', '#8a3a2a', '#a04a2e'];
  for (const [x, y, w, h] of [[-14, 596, 78, 66], [58, 606, 64, 52], [116, 590, 60, 74], [556, 604, 66, 56], [618, 592, 74, 76], [684, 608, 62, 54]]) casaP(g, x, y, w, h, P[Math.floor(rnd() * 5)], T[Math.floor(rnd() * 3)], rnd() < 0.75);
  g.fillStyle = '#f3dfb6'; g.beginPath(); g.rect(508, 462, 48, 140); g.fill(); borde(g, 4); g.beginPath(); g.moveTo(498, 464); g.lineTo(532, 398); g.lineTo(566, 464); g.closePath(); g.fillStyle = '#b5432e'; g.fill(); borde(g, 4);   // la iglesia, con su campana
  g.beginPath(); g.moveTo(518, 516); g.lineTo(518, 494); g.arc(532, 494, 14, Math.PI, 0); g.lineTo(546, 516); g.closePath(); g.fillStyle = '#241d7a'; g.fill(); borde(g, 3); huevo(g, 532, 505, 8, 9, '#ffc526', 2.5); g.beginPath(); g.moveTo(532, 398); g.lineTo(532, 372); g.moveTo(523, 381); g.lineTo(541, 381); borde(g, 5);
  g.restore(); const n = g.createLinearGradient(0, 500, 0, H); n.addColorStop(0, '#ffffff'); n.addColorStop(0.35, '#dbe6ff'); n.addColorStop(1, '#a9bdf2');
  g.beginPath(); g.moveTo(-10, 542); g.quadraticCurveTo(150, 500, 360, 510); g.quadraticCurveTo(560, 520, 730, 536); g.lineTo(730, H + 10); g.lineTo(-10, H + 10); g.closePath(); g.fillStyle = n; g.fill(); borde(g, 5);
  g.fillStyle = 'rgba(80,100,200,.16)'; g.beginPath(); g.ellipse(352, 527, 176, 16, 0, 0, PI2); g.fill();
  M.A.casita(g, M.i, 176, 262, 352, 276);             // la casita, con sus tuneos (o su tumba): nada que no esté en el mapa
  g.beginPath(); g.moveTo(-10, 850); g.quadraticCurveTo(190, 800, 380, 822); g.quadraticCurveTo(560, 842, 730, 812); g.lineTo(730, H + 10); g.lineTo(-10, H + 10); g.closePath(); g.fillStyle = '#eef3ff'; g.fill();
  g.beginPath(); g.moveTo(-10, 1012); g.quadraticCurveTo(170, 978, 360, 996); g.quadraticCurveTo(560, 1012, 730, 978); g.lineTo(730, H + 10); g.lineTo(-10, H + 10); g.closePath(); const n2 = g.createLinearGradient(0, 980, 0, H); n2.addColorStop(0, '#ffffff'); n2.addColorStop(1, '#b7c8f5'); g.fillStyle = n2; g.fill(); borde(g, 5);
  regalo(g, 72, 1238, 92, 70, '#ff2e4d', '#ffd43b'); regalo(g, 152, 1256, 66, 52, '#2f7bff', '#fff'); arbolito(g, 644, 1256, 118); monigote(g, 552, 1258);
  pon(g, 'EL VILLANCICO DE', W / 2, 96, 37, '#ffd43b', { borde: 9, sombra: 3 }); M.cart = cartel(g, M.nombre, 128, 640, 72);
}
function regalo(g, x, y, w, h, col, lazo) { g.fillStyle = col; caja(g, x - w / 2, y - h, w, h, 7); g.fill(); borde(g, 4.5); g.fillStyle = lazo; g.beginPath(); g.rect(x - w * 0.09, y - h, w * 0.18, h); g.fill(); borde(g, 3); g.beginPath(); g.moveTo(x, y - h); g.bezierCurveTo(x - 34, y - h - 34, x - 44, y - h + 2, x, y - h); g.bezierCurveTo(x + 34, y - h - 34, x + 44, y - h + 2, x, y - h); g.fill(); borde(g, 4); }
function arbolito(g, x, y, h) { g.fillStyle = '#8a5a2b'; g.beginPath(); g.rect(x - 9, y - 20, 18, 20); g.fill(); borde(g, 4); for (const [a, b, w] of [[0.16, 0.62, 0.42], [0.42, 0.82, 0.34], [0.64, 1, 0.25]]) { g.beginPath(); g.moveTo(x - h * w, y - h * a); g.quadraticCurveTo(x, y - h * a + 12, x + h * w, y - h * a); g.lineTo(x, y - h * b); g.closePath(); g.fillStyle = '#19a35c'; g.fill(); borde(g, 4); }
  for (const [a, b, c] of [[-0.2, 0.24, '#ff2e4d'], [0.16, 0.28, '#ffd43b'], [-0.08, 0.5, '#2f7bff'], [0.1, 0.54, '#ff5fa2'], [0, 0.74, '#ffd43b']]) bola(g, x + h * a, y - h * b, 6, c, 2.5); estrella(g, x, y - h * 1.02, 15, '#ffd43b'); }
function estrella(g, x, y, r, col) { g.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, q = k % 2 ? r * 0.46 : r; g[k ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fillStyle = col; g.fill(); borde(g, 3.5); }
function monigote(g, x, y) { huevo(g, x, y - 26, 36, 32, '#fff', 4.5); bola(g, x, y - 76, 25, '#fff', 4.5); bola(g, x - 8, y - 81, 3, TINTA); bola(g, x + 8, y - 81, 3, TINTA); g.beginPath(); g.moveTo(x, y - 76); g.lineTo(x + 22, y - 71); g.lineTo(x, y - 69); g.closePath(); g.fillStyle = '#ff8c1a'; g.fill(); borde(g, 2.5); g.fillStyle = '#d90f1e'; caja(g, x - 24, y - 60, 48, 12, 5); g.fill(); borde(g, 3); bola(g, x, y - 32, 3.4, TINTA); bola(g, x, y - 18, 3.4, TINTA); }

// ----- los que cantan. p: { t, b: [ancho, alto] de la boca (0–1), c: si canta, r: pulso (0–1), o: ojos cerrados, a: agudo }
function ojos(g, x, y, d, p, r) { for (const k of [-1, 1]) { if (p.o) { g.beginPath(); g.arc(x + k * d, y + 2, r * 1.15, Math.PI * 1.1, Math.PI * 1.9); borde(g, 4.5); } else { huevo(g, x + k * d, y, r, r * 1.18, TINTA); bola(g, x + k * d - r * 0.3, y - r * 0.4, r * 0.36, '#fff'); } } }
function boca(g, x, y, p, e, risa) { const [a, b] = p.b; if (b < 0.08) { g.beginPath(); g.moveTo(x - 13 * e, y); g.quadraticCurveTo(x, y + (risa || 9) * e, x + 13 * e, y); borde(g, 4.5); return; }
  const w = (7 + 13 * a) * e, h = (3 + 17 * b) * e; g.save(); g.beginPath(); g.ellipse(x, y + h * 0.35, w, h, 0, 0, PI2); g.fillStyle = '#5a0f22'; g.fill(); g.save(); g.clip(); huevo(g, x, y + h * 1.25, w * 0.8, h * 0.62, '#ff7d93'); if (b > 0.45) { g.fillStyle = '#fff'; g.fillRect(x - w, y - h, w * 2, h * 0.62); } g.restore(); g.beginPath(); g.ellipse(x, y + h * 0.35, w, h, 0, 0, PI2); borde(g, 4.5); g.restore(); }
function brazo(g, x0, y0, x1, y1, x2, y2, col, piel, gr) { g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(x1, y1, x2, y2); borde(g, gr + 9); g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(x1, y1, x2, y2); borde(g, gr, col); bola(g, x2, y2, gr * 0.62, piel, 4.5); }
function cuerpo(g, w, alto, col) { for (const k of [-1, 1]) { huevo(g, k * w * 0.42, -8, 23, 13, '#3a2a22', 4.5); } g.beginPath(); g.moveTo(-w, -14); g.quadraticCurveTo(-w * 1.02, -alto * 0.7, -w * 0.62, -alto); g.lineTo(w * 0.62, -alto); g.quadraticCurveTo(w * 1.02, -alto * 0.7, w, -14); g.quadraticCurveTo(0, -2, -w, -14); g.closePath(); g.fillStyle = col; g.fill(); borde(g, 5.5); }
function bufanda(g, y, w, c1, c2, p, lado) { g.fillStyle = c1; caja(g, -w, y - 13, w * 2, 26, 12); g.fill(); borde(g, 5); g.save(); g.translate((lado || 1) * w * 0.5, y + 8); g.rotate(0.1 + 0.12 * Math.sin(p.t * 5)); g.fillStyle = c1; caja(g, -12, 0, 24, 48, 6); g.fill(); g.fillStyle = c2; g.fillRect(-10, 14, 20, 8); g.fillRect(-10, 30, 20, 8); caja(g, -12, 0, 24, 48, 6); borde(g, 4.5); g.restore(); }
function abuelo(g, p) {
  const piel = '#f0b98a', sube = Math.sin(p.r * PI2); cuerpo(g, 66, 160, '#8a5a2b'); bufanda(g, -160, 50, '#d90f1e', '#ffffff', p, -1);
  g.beginPath(); g.moveTo(-36, -106); g.bezierCurveTo(-58, -78, -48, -30, -26, -28); g.lineTo(26, -28); g.bezierCurveTo(48, -30, 58, -78, 36, -106); g.closePath(); g.fillStyle = '#d0763b'; g.fill(); borde(g, 5); g.fillStyle = '#f3dfb6'; g.fillRect(-40, -72, 80, 9);   // la zambomba
  huevo(g, 0, -106, 37, 10, '#f7e7c4', 4.5); g.beginPath(); g.moveTo(0, -106); g.lineTo(0, -152); borde(g, 9); g.beginPath(); g.moveTo(0, -106); g.lineTo(0, -152); borde(g, 4, '#e2c690');
  brazo(g, -54, -138, -84, -84, -42, -62, '#8a5a2b', piel, 24); brazo(g, 54, -138, 82, -104, 8, -130 - 14 * sube, '#8a5a2b', piel, 24);
  bola(g, 0, -220, 60, piel, 5.5); for (const k of [-1, 1]) huevo(g, k * 60, -216, 11, 15, piel, 4.5);
  boca(g, 0, -188, p, 1.05); g.beginPath(); g.moveTo(0, -203); g.bezierCurveTo(-18, -214, -40, -198, -47, -184); g.bezierCurveTo(-30, -184, -12, -186, 0, -194); g.bezierCurveTo(12, -186, 30, -184, 47, -184); g.bezierCurveTo(40, -198, 18, -214, 0, -203); g.closePath(); g.fillStyle = '#f4f4fa'; g.fill(); borde(g, 4);
  huevo(g, 0, -213, 13, 11, '#e09a6c', 4); ojos(g, 0, -235, 23, p, 6.5); for (const k of [-1, 1]) { g.beginPath(); g.moveTo(k * 12, -251 - 4 * p.a); g.quadraticCurveTo(k * 25, -260 - 5 * p.a, k * 37, -249 - 2 * p.a); borde(g, 9); g.beginPath(); g.moveTo(k * 12, -251 - 4 * p.a); g.quadraticCurveTo(k * 25, -260 - 5 * p.a, k * 37, -249 - 2 * p.a); borde(g, 4.5, '#f4f4fa'); }
  g.beginPath(); g.ellipse(6, -268, 70, 22, -0.1, 0, PI2); g.fillStyle = '#23305e'; g.fill(); borde(g, 5.5); g.beginPath(); g.moveTo(8, -289); g.lineTo(13, -301); borde(g, 7);
}
function abuela(g, p) {
  const piel = '#f6cda6', va = Math.sin(p.r * PI2 * 2); cuerpo(g, 62, 150, '#5d3fd3'); bola(g, 0, -262, 25, '#d8dbe8', 5); bola(g, 0, -212, 63, '#d8dbe8', 5.5);
  g.beginPath(); g.moveTo(-60, -138); g.quadraticCurveTo(0, -166, 60, -138); g.lineTo(0, -62); g.closePath(); g.fillStyle = '#ff5fa2'; g.fill(); borde(g, 5); for (const [x, y] of [[-26, -124], [26, -124], [0, -98], [0, -132]]) bola(g, x, y, 4.5, '#ffd43b');
  g.save(); g.translate(-30, -70); g.rotate(0.14); g.fillStyle = '#e8f6ff'; caja(g, -15, -44, 30, 66, 8); g.fill(); g.strokeStyle = '#7fb6e6'; g.lineWidth = 2.5; g.beginPath(); for (let k = -38; k < 22; k += 9) { g.moveTo(-14, k); g.lineTo(14, k + 9); g.moveTo(14, k); g.lineTo(-14, k + 9); } g.stroke(); caja(g, -15, -44, 30, 66, 8); borde(g, 4.5); g.fillStyle = '#e8f6ff'; caja(g, -7, -62, 14, 20, 3); g.fill(); borde(g, 4); g.fillStyle = '#d90f1e'; caja(g, -9, -70, 18, 11, 3); g.fill(); borde(g, 4); g.fillStyle = '#ffd43b'; g.fillRect(-13, -18, 26, 16); g.restore();   // la botella de anís
  g.save(); g.translate(12, -74 + 15 * va); g.rotate(-1.25); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -48); borde(g, 9); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -48); borde(g, 4, '#c9ced9'); huevo(g, 0, -54, 8, 12, '#c9ced9', 4); g.restore();
  brazo(g, -52, -128, -82, -90, -36, -46, '#5d3fd3', piel, 22); brazo(g, 52, -128, 78, -92, 18, -72 + 15 * va, '#5d3fd3', piel, 22);
  bola(g, 0, -204, 55, piel, 5.5); g.beginPath(); g.arc(0, -206, 56, Math.PI * 1.03, Math.PI * 1.97); g.quadraticCurveTo(10, -244, -54, -216); g.closePath(); g.fillStyle = '#d8dbe8'; g.fill(); borde(g, 4.5);
  for (const k of [-1, 1]) huevo(g, k * 34, -184, 10, 7, 'rgba(255,110,130,.45)'); boca(g, 0, -178, p, 0.95); ojos(g, 0, -206, 22, p, 6); huevo(g, 0, -192, 6, 5, '#e5a87c', 3.5);
  for (const k of [-1, 1]) { g.beginPath(); g.arc(k * 22, -205, 18, 0, PI2); borde(g, 4.5, '#d90f1e'); } g.beginPath(); g.moveTo(-4, -207); g.lineTo(4, -207); borde(g, 4.5, '#d90f1e');
  for (const k of [-1, 1]) bola(g, k * 55, -188, 5, '#ffd43b', 3);
}
function nina(g, p) {
  const piel = '#c98a5b', mu = Math.sin(p.r * PI2); for (const k of [-1, 1]) { huevo(g, k * 58, -176, 15, 27, '#2b1a14', 4.5, k * 0.35); bola(g, k * 52, -198, 8, '#ff2e4d', 3.5); }
  cuerpo(g, 52, 126, '#19a35c'); g.fillStyle = '#fff'; g.fillRect(-6, -118, 12, 100); for (const y of [-96, -70, -44]) bola(g, 0, y, 5, '#ffd43b', 2.5); bufanda(g, -128, 40, '#ffffff', '#ff2e4d', p);
  brazo(g, -42, -106, -70, -74, -50, -46, '#19a35c', piel, 20); bola(g, 0, -184, 50, piel, 5.5); for (const k of [-1, 1]) huevo(g, k * 31, -166, 10, 7, 'rgba(255,90,90,.35)');
  boca(g, 0, -162, p, 0.95); ojos(g, 0, -187, 20, p, 7); huevo(g, 0, -174, 5, 4, '#a86a40', 3);
  g.beginPath(); g.moveTo(-50, -200); g.bezierCurveTo(-46, -262, 4, -286, 52, -262 + 8 * mu); g.bezierCurveTo(70, -252, 78, -236, 74, -222 + 10 * mu); g.bezierCurveTo(56, -244, 50, -226, 50, -200); g.closePath(); g.fillStyle = '#ff2e4d'; g.fill(); borde(g, 5.5); bola(g, 75, -214 + 10 * mu, 14, '#fff', 4.5); g.fillStyle = '#fff'; caja(g, -57, -214, 114, 26, 13); g.fill(); borde(g, 5);
  g.save(); g.translate(72, -150 - 10 * mu); g.rotate(0.25 + 0.32 * mu); g.beginPath(); g.ellipse(0, 0, 33, 33, 0, 0, PI2); g.fillStyle = '#e2a05a'; g.fill(); borde(g, 5); bola(g, 0, 0, 23, '#fff3dc', 3.5); for (let k = 0; k < 6; k++) { const a = k * PI2 / 6 + 0.3; bola(g, Math.cos(a) * 28, Math.sin(a) * 28, 6, '#ffd43b', 2.5); } g.restore();   // la pandereta
  brazo(g, 42, -106, 74, -92, 60, -126 - 8 * mu, '#19a35c', piel, 20);
}
function oveja(g, p) {
  for (const k of [-1, 1]) { g.fillStyle = '#3b3550'; caja(g, k * 26 - 9, -34, 18, 34, 6); g.fill(); borde(g, 4.5); }
  g.beginPath(); const N = 11; for (let k = 0; k <= N; k++) { const a = k * PI2 / N, x = Math.cos(a) * 58, y = -84 + Math.sin(a) * 48; if (!k) g.moveTo(x, y); else { const m = a - PI2 / N / 2; g.quadraticCurveTo(Math.cos(m) * 86, -84 + Math.sin(m) * 74, x, y); } } g.closePath(); g.fillStyle = '#fff'; g.fill(); borde(g, 5.5);
  for (const k of [-1, 1]) huevo(g, k * 50, -168, 21, 10, '#4a4366', 4.5, k * 0.45); huevo(g, 0, -158, 41, 49, '#4a4366', 5.5); huevo(g, 0, -134, 27, 20, '#635a85');
  boca(g, 0, -132, p, 0.85, 7); bola(g, -7, -146, 3, TINTA); bola(g, 7, -146, 3, TINTA); for (const k of [-1, 1]) { if (p.o) { g.beginPath(); g.arc(k * 17, -168, 9, Math.PI * 1.1, Math.PI * 1.9); borde(g, 4.5, '#fff'); } else { bola(g, k * 17, -170, 11, '#fff', 3.5); bola(g, k * 17 + 2, -168, 5, TINTA); } }
  g.beginPath(); g.moveTo(-38, -188); g.bezierCurveTo(-38, -232, 38, -232, 38, -188); g.closePath(); g.fillStyle = '#2f7bff'; g.fill(); borde(g, 5); g.fillStyle = '#ffd43b'; caja(g, -43, -197, 86, 19, 9); g.fill(); borde(g, 4.5); bola(g, 0, -228, 12, '#ffd43b', 4.5);
}
function pato(g, x, y, e, gi) {                     // el patito de goma, con su gorro: salta de sílaba en sílaba
  g.save(); g.translate(x, y); g.rotate(gi); g.scale(e, e); g.beginPath(); g.moveTo(-34, -20); g.quadraticCurveTo(-30, 2, 0, 2); g.quadraticCurveTo(30, 2, 28, -18); g.quadraticCurveTo(22, -32, 2, -28); g.quadraticCurveTo(-14, -24, -34, -32); g.closePath(); g.fillStyle = '#ffd43b'; g.fill(); borde(g, 4.5);
  bola(g, 13, -42, 18, '#ffd43b', 4.5); g.beginPath(); g.moveTo(28, -46); g.quadraticCurveTo(46, -44, 44, -38); g.quadraticCurveTo(38, -32, 28, -36); g.closePath(); g.fillStyle = '#ff8c1a'; g.fill(); borde(g, 3.5); bola(g, 18, -46, 3.4, TINTA); g.beginPath(); g.arc(-4, -16, 10, 0.2, Math.PI * 0.95); borde(g, 3.5);
  g.beginPath(); g.moveTo(-3, -53); g.quadraticCurveTo(6, -80, -14, -72); g.quadraticCurveTo(18, -92, 29, -56); g.closePath(); g.fillStyle = '#ff2e4d'; g.fill(); borde(g, 3.5); bola(g, -14, -71, 5.5, '#fff', 3); g.fillStyle = '#fff'; g.save(); g.translate(13, -56); g.rotate(-0.06); caja(g, -19, -5, 38, 10, 5); g.fill(); borde(g, 3.2); g.restore(); g.restore();
}
const CANTORES = [{ f: abuelo, x: 122, y: 826, e: 0.98 }, { f: abuela, x: 292, y: 842, e: 0.96 }, { f: nina, x: 450, y: 838, e: 0.98 }, { f: oveja, x: 620, y: 832, e: 0.98 }];
const BOCA = { a: [0.8, 1], e: [0.95, 0.55], i: [1, 0.28], o: [0.35, 0.85], u: [0.12, 0.5] };
function monta(g, M) {                              // lo que se calcula una vez: las bocas, las líneas del karaoke y por dónde salta el patito
  const C = M.C; M.semilla = 1; for (const ch of String(M.c)) M.semilla = (M.semilla * 33 + ch.charCodeAt(0)) % 2147483646; M.semilla++;
  M.bocas = C.V.map((v) => v.flatMap((x) => x.ev).sort((a, b) => a.t - b.t)); M.lin = [];
  C.lineas.forEach((l, q) => { const P = []; l.pal.forEach((w, k) => P.push({ w, k })); let f = 54, filas;
    for (; f > 26; f -= 2) { filas = [[]]; let x = 0; const esp = mide(g, ' ', f) * 1.02; for (const p of P) { p.an = mide(g, p.w, f); if (x && x + p.an > 596) { filas.push([]); x = 0; } p.x = x; filas[filas.length - 1].push(p); x += p.an + esp; } if (filas.length <= 2 && Math.max(...P.map((p) => p.an)) <= 600) break; }
    filas.forEach((F, j) => { const u = F[F.length - 1], an = u.x + u.an; F.forEach((p) => { p.x += W / 2 - an / 2; p.y = (filas.length > 1 ? 893 + j * 62 : 925) + f * 0.1; }); });
    const s = l.ev.map((e) => { const p = P[e.tok], a = P[e.tok2 != null ? e.tok2 : e.tok], x0 = p.x, x1 = e.tok2 != null ? a.x + a.an * 0.3 : p.x + p.an; return { t: e.t, x: e.tok2 != null ? (p.x + p.an + a.x) / 2 : x0 + (x1 - x0) * ((e.k + 0.5) / e.kn), y: 838 }; });
    P.forEach((p) => { const E = l.ev.filter((e) => e.tok === p.k || e.tok2 === p.k); p.t0 = E.length ? E[0].t : l.t0; p.t1 = E.length ? E[E.length - 1].t + E[E.length - 1].dt * 0.9 : l.t0; });
    const sig = C.lineas[q + 1]; M.lin.push({ P, f, s, t0: l.t0, t1: l.t1, ve: q ? Math.max(C.lineas[q - 1].t1 + 0.02, l.t0 - 0.5) : 1.35, sec: l.sec, hasta: sig ? Math.max(l.t1 + 0.02, sig.t0 - 0.5) : 1e9 }); });
  M.copos = []; let s = M.semilla; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let k = 0; k < 64; k++) M.copos.push([rnd() * W, rnd() * 1300, 2 + rnd() * 4.2, 50 + rnd() * 70, rnd() * 6]);
  M.caen = []; for (let k = 0; k < 30; k++) M.caen.push([36 + ((k * 0.382 + rnd() * 0.2) % 1) * 648, k * 0.23 + rnd() * 0.2, 290 + rnd() * 130, rnd() * 6, 46 + rnd() * 34]);
}
function bocaDe(E, t) { let e = null; for (let i = 0; i < E.length; i++) { if (E[i].t > t + 0.02) break; e = E[i]; } if (!e) return [[0, 0], 0, 0]; const d = t - e.t, r = d / e.dt; if (r > (e.fin ? 1.05 : 1.2)) return [[0, 0], 0, 0];
  const B = BOCA[r > 0.6 && e.h ? e.h : e.v], cie = Math.min(1, (d + 0.03) / 0.05) * (r > 0.82 ? Math.max(0.25, (1 - r) / 0.18 * 0.75 + 0.25) : 1); return [[B[0], B[1] * cie], 1, e.n[0][1] >= 12 ? 1 : 0]; }
function pinta(g, M, t) {
  const C = M.C, K2 = K * 2; g.drawImage(M.fondo, 0, 0, W, H); const pulso = (t / (K2 * 2)) % 1, calma = M.calma ? 0.25 : 1;
  const fin = t >= C.xfin * K - 0.3, c2 = t >= (C.xc2 - 2.5) * K && t < (C.xe2 - 0.2) * K;
  // estrellas fugaces no: nieve
  g.fillStyle = '#fff'; for (const [x, y, r, v, f] of M.copos) { const yy = (y + v * t * (M.calma ? 0.4 : 1)) % 1300 - 10; g.globalAlpha = yy > 985 ? 0.35 : 0.9; g.beginPath(); g.arc(((x + 16 * Math.sin(t * 0.9 + f)) + W) % W, yy, r, 0, PI2); g.fill(); } g.globalAlpha = 1;
  if (c2) { const a = t - (C.xc2 - 2.5) * K, q = Math.min(1, a / 0.25, ((C.xe2 - 0.2) * K - t) / 0.25); if (M.llueve && !M.calma) { g.font = '48px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (const [x, r, v, f, z] of M.caen) { const d = v * (a - r - 0.5), y = M.sube ? 820 - d : 225 + d; if (d < 0 || d > 595) continue; g.save(); g.globalAlpha = Math.min(1, (820 - y) / 70, (y - 240) / 40 + 0.2); g.translate(x, y); g.rotate(Math.sin(f + a * 3) * 0.5); g.scale(z / 48, z / 48); g.fillText(M.llueve, 0, 0); g.restore(); } }
    if (M.rot) { const an = mide(g, M.rot, 25, 800) + 44, y = M.cart.y + M.cart.h + 34; g.globalAlpha = q; g.fillStyle = TINTA; caja(g, W / 2 - an / 2, y - 21, an, 42, 21); g.fill(); g.lineWidth = 3; g.strokeStyle = '#ffd43b'; g.stroke(); pon(g, M.rot, W / 2, y + 9, 25, '#ffffff', { peso: 800 }); g.globalAlpha = 1; } }
  if (fin) fuegos(g, M, t - (C.xf) * K);
  for (let k = 3; k >= 0; k--) { const z = CANTORES[k], [b, c, a] = bocaDe(M.bocas[k], t), fi = k * 0.9, bal = Math.sin(Math.PI * t / K2 + fi * 0.2) * (k % 2 ? -1 : 1), bot = Math.abs(Math.sin(Math.PI * t / K2)), ene = (c ? 1 : 0.55) * calma, empieza = t < 1.3 ? t / 1.3 : 1;
    const p = { t, b, c, r: pulso, a: a * c, o: a && c ? 1 : (t * 0.31 + k * 0.37) % 1 < 0.035 };
    g.fillStyle = 'rgba(60,80,170,.2)'; g.beginPath(); g.ellipse(z.x, z.y - 2, 74 * z.e, 13, 0, 0, PI2); g.fill();
    g.save(); g.translate(z.x, z.y - bot * 9 * ene * empieza); g.rotate(bal * 0.05 * ene * empieza); g.scale(z.e * (1 + 0.012 * bot * ene), z.e * (1 - 0.014 * (1 - bot) * ene)); z.f(g, p); g.restore(); }
  for (const e of C.beee) if (t >= e.t - 0.05 && t < e.t + e.dt + 0.25) { const a = Math.min(1, (t - e.t + 0.05) / 0.1); g.save(); g.translate(594, 590); g.scale(a, a); g.beginPath(); g.ellipse(0, 0, 84, 36, 0, 0, PI2); g.fillStyle = '#fff'; g.fill(); borde(g, 5); g.beginPath(); g.moveTo(4, 33); g.lineTo(26, 60); g.lineTo(36, 28); g.closePath(); g.fill(); g.beginPath(); g.moveTo(4, 35); g.lineTo(26, 60); g.lineTo(36, 30); borde(g, 5); pon(g, '¡BEEEE!', 0, 11, 31, TINTA); g.restore(); }
  karaoke(g, M, t);
  pie(g, M, t, fin);
}
function fuegos(g, M, t) { const C = [['#ffd43b', '#fff'], ['#ff5fa2', '#ffd43b'], ['#7dffc4', '#fff'], ['#9fe6ff', '#ff8a99'], ['#ffd43b', '#ff2e4d']]; [[110, 330, 0], [600, 420, 0.35], [90, 520, 0.8], [640, 300, 1.15], [360, 290, 1.5], [120, 380, 2.0], [610, 470, 2.3]].forEach(([x, y, r], q) => { const a = t - r; if (a < 0 || a > 1.1) return; const R = 105 * (1 - Math.exp(-a * 5)), c = C[q % 5]; g.globalAlpha = Math.max(0, 1 - a / 1.1); for (let k = 0; k < 18; k++) { const an = k / 18 * PI2 + q; g.beginPath(); g.moveTo(x + Math.cos(an) * R * 0.55, y + Math.sin(an) * R * 0.55 + a * a * 26); g.lineTo(x + Math.cos(an) * R, y + Math.sin(an) * R + a * a * 34); borde(g, 5.5, c[k % 2]); } g.globalAlpha = 1; }); }
function karaoke(g, M, t) {                         // la letra, palabra a palabra, y el patito que va saltando
  const y0 = 836, h = 152; g.fillStyle = 'rgba(5,9,28,.35)'; caja(g, 28, y0 + 8, 664, h, 26); g.fill(); g.fillStyle = '#17124f'; caja(g, 28, y0, 664, h, 26); g.fill(); borde(g, 5.5); g.lineWidth = 3; g.strokeStyle = '#ffd43b'; caja(g, 36, y0 + 8, 648, h - 16, 19); g.stroke();
  let L = null; for (const l of M.lin) if (t >= l.ve && t < l.hasta) L = l; const acaba = t > M.lin[M.lin.length - 1].t1 + 0.9;
  if (acaba) { const a = Math.min(1, (t - M.lin[M.lin.length - 1].t1 - 0.9) / 0.3); g.globalAlpha = a; pon(g, 'Haz el de tu pueblo, gratis:', W / 2, 896, 34, '#fff', { peso: 800 }); pon(g, 'loquepasahoy.es', W / 2, 955, 57, '#ffd43b'); g.globalAlpha = 1; pato(g, 92, 840, 1.15, 0.12 * Math.sin(t * 8)); return; }
  if (!L) { pon(g, t < 1.35 ? '(Afinando…)' : '…', W / 2, 928, 44, '#b9c2ff', { peso: 800 }); pato(g, W / 2, 842 - 10 * Math.abs(Math.sin(Math.PI * t / K / 2)), 1, 0); return; }
  for (const p of L.P) { const ya = t >= p.t1, va = !ya && t >= p.t0; pon(g, p.w, p.x, p.y, L.f, ya ? '#ffd43b' : va ? '#ffffff' : '#a9b4ff', { al: 'left', borde: va ? 10 : 0 }); if (va) { g.fillStyle = '#ff2e4d'; caja(g, p.x, p.y + L.f * 0.16, Math.max(8, p.an * Math.min(1, (t - p.t0) / (p.t1 - p.t0))), 7, 3.5); g.fill(); } }
  const S = L.s; let k = -1; while (k + 1 < S.length && S[k + 1].t <= t) k++; const a = k < 0 ? { t: L.ve - 0.05, x: 60, y: 838 } : S[k], b = S[k + 1] || { t: L.t1 + 0.4, x: 664, y: 838 }, sa = Math.max(0.05, Math.min(0.42, b.t - a.t)), v = Math.max(0, Math.min(1, (t - (b.t - sa)) / sa));   // el salto dura como mucho 0,42 s y cae justo en la sílaba
  const x = a.x + (b.x - a.x) * v, y = a.y + (b.y - a.y) * v - Math.sin(Math.PI * v) * 46; pato(g, Math.max(62, Math.min(W - 66, x)), y + 2, 0.92, (b.x < a.x ? -1 : 1) * 0.16 * Math.sin(Math.PI * v));
}
function pie(g, M, t, fin) {                        // abajo: la web (y, si se ha puesto, a quién va dedicado)
  const y = M.para ? 1124 : 1066; g.fillStyle = TINTA; caja(g, 196, y - 30, 328, 60, 30); g.fill(); borde(g, 4, '#ffd43b'); pon(g, 'loquepasahoy.es', W / 2, y + 11, 32, '#ffffff');
  if (M.para) { const s = 'Para ' + M.para, f = Math.min(50, 50 * 600 / mide(g, s, 50)); pon(g, s, W / 2, 1066, f, '#d90f1e'); }
}
/* ---------- 6. El vídeo: un MP4 de los de toda la vida, con el índice delante y su duración. Chrome y Safari graban el MP4 a trozos («fragmentado») y sin duración, y así
   a WhatsApp, a la galería o a TikTok se les puede atragantar: aplana() lo rehace sin tocar la imagen ni el sonido. Y donde MediaRecorder no sabe hacer H.264 con AAC
   (Chrome en Android), se codifica con WebCodecs, fotograma a fotograma, y lo monta mp4(). */
const n2 = (n) => [n >> 8 & 255, n & 255], n4 = (n) => [n >>> 24 & 255, n >>> 16 & 255, n >>> 8 & 255, n & 255], ceros = (n) => new Array(n).fill(0), letras = (s) => Array.from(s, (c) => c.charCodeAt(0));
function une(L) { let n = 0; for (const x of L) n += x.length; const o = new Uint8Array(n); n = 0; for (const x of L) { o.set(x, n); n += x.length; } return o; }
const atomo = (t, ...p) => { const d = une(p); return une([n4(d.length + 8), letras(t), d]); }, atomoV = (t, f, ...p) => atomo(t, n4(f), ...p);        // atomoV: con versión y «flags»
const MATRIZ = [...n4(65536), ...ceros(12), ...n4(65536), ...ceros(12), ...n4(1073741824)];
/* pistas: [{ v: es vídeo, w, h, esc: unidades por segundo, entrada: la descripción del códec, ini: cuándo empieza, m: [{ d: bytes, dur, cts, clave }] }] → los trozos del archivo */
function mp4(pistas) {
  const MS = 1000, P = pistas.filter((p) => p.m.length).map((p) => ({ ...p, m: p.m.slice() })), i0 = Math.min(...P.map((p) => (p.ini || 0) / p.esc));
  for (const p of P) { p.hueco = Math.round((p.ini || 0) - i0 * p.esc); if (p.v && p.hueco > 0) { p.m[0] = { ...p.m[0], dur: p.m[0].dur + p.hueco }; p.hueco = 0; } p.dur = p.m.reduce((a, x) => a + x.dur, 0); p.ms = Math.round((p.dur + p.hueco) / p.esc * MS);
    p.trozos = []; let t = 0, q = null; for (const x of p.m) { if (!q || t - q.t >= p.esc * 0.5) { q = { t, n: 0, L: [], s: (t + p.hueco) / p.esc }; p.trozos.push(q); } q.n++; q.L.push(x.d); q.b = (q.b || 0) + x.d.length; t += x.dur; } }       // trozos de medio segundo
  const orden = []; P.forEach((p) => p.trozos.forEach((q) => orden.push(q))); orden.sort((a, b) => a.s - b.s); let pos = 0; for (const q of orden) { q.pos = pos; pos += q.b; }
  const corre = (L) => { const r = []; for (const v of L) { const u = r[r.length - 1]; if (u && u[1] === v) u[0]++; else r.push([1, v]); } return r.flatMap(([n, v]) => [...n4(n), ...n4(v)]); }, filas = (L, k) => [...n4(L.length / (4 * k)), ...L];
  const total = Math.max(...P.map((p) => p.ms)), moov = (base) => atomo('moov', atomoV('mvhd', 0, ceros(8), n4(MS), n4(total), n4(65536), n2(256), ceros(10), MATRIZ, ceros(24), n4(P.length + 1)), ...P.map((p, i) => {
    const cts = p.m.some((x) => x.cts), claves = p.m.map((x, k) => (x.clave ? k + 1 : 0)).filter(Boolean), sc = []; p.trozos.forEach((q, k) => { if (!k || p.trozos[k - 1].n !== q.n) sc.push(...n4(k + 1), ...n4(q.n), ...n4(1)); });
    return atomo('trak', atomoV('tkhd', 3, ceros(8), n4(i + 1), ceros(4), n4(p.ms), ceros(8), ceros(4), n2(p.v ? 0 : 256), ceros(2), MATRIZ, n4((p.v ? p.w : 0) * 65536), n4((p.v ? p.h : 0) * 65536)),
      p.hueco > 0 ? atomo('edts', atomoV('elst', 0, n4(2), n4(Math.round(p.hueco / p.esc * MS)), n4(-1), n4(65536), n4(Math.round(p.dur / p.esc * MS)), n4(0), n4(65536))) : [],
      atomo('mdia', atomoV('mdhd', 0, ceros(8), n4(p.esc), n4(p.dur), n2(0x55c4), ceros(2)), atomoV('hdlr', 0, ceros(4), letras(p.v ? 'vide' : 'soun'), ceros(12), letras(p.v ? 'Video' : 'Sonido'), [0]),
        atomo('minf', p.v ? atomoV('vmhd', 1, ceros(8)) : atomoV('smhd', 0, ceros(4)), atomo('dinf', atomoV('dref', 0, n4(1), atomoV('url ', 1))),
          atomo('stbl', atomoV('stsd', 0, n4(1), p.entrada), atomoV('stts', 0, filas(corre(p.m.map((x) => x.dur)), 2)), cts ? atomoV('ctts', 0, filas(corre(p.m.map((x) => x.cts || 0)), 2)) : [], p.v && claves.length < p.m.length ? atomoV('stss', 0, n4(claves.length), claves.flatMap(n4)) : [],
            atomoV('stsc', 0, filas(sc, 3)), atomoV('stsz', 0, n4(0), n4(p.m.length), p.m.flatMap((x) => n4(x.d.length))), atomoV('stco', 0, n4(p.trozos.length), p.trozos.flatMap((q) => n4(base + q.pos))))))); }));
  const ftyp = atomo('ftyp', letras('isom'), n4(512), letras('isomiso2avc1mp41')), M0 = moov(0), M = moov(ftyp.length + M0.length + 8); return [ftyp, M, une([n4(pos + 8), letras('mdat')]), ...orden.flatMap((q) => q.L)];
}
function aplana(u) {                                // MP4 fragmentado → sus pistas, para mp4(). null si no lo es o no se entiende
  const D = new DataView(u.buffer, u.byteOffset, u.byteLength), L4 = (p) => String.fromCharCode(u[p], u[p + 1], u[p + 2], u[p + 3]), U = (p) => D.getUint32(p), U8 = (p) => U(p) * 4294967296 + U(p + 4);
  const hijas = (a, b) => { const r = []; while (a + 8 <= b) { let n = U(a), h = 8; if (n === 1) { n = U8(a + 8); h = 16; } else if (!n) n = b - a; if (n < h) break; r.push({ t: L4(a + 4), ini: a, a: a + h, b: Math.min(b, a + n) }); a += n; } return r; }, hija = (c, ...T) => { for (const t of T) { c = c && hijas(c.a, c.b).find((x) => x.t === t); } return c; };
  const arriba = hijas(0, u.length), moov = arriba.find((x) => x.t === 'moov'), moofs = arriba.filter((x) => x.t === 'moof'); if (!moov || !moofs.length) return null;
  const P = new Map(), mvex = hija(moov, 'mvex'); for (const k of hijas(moov.a, moov.b)) { if (k.t !== 'trak') continue; const tk = hija(k, 'tkhd'), md = hija(k, 'mdia', 'mdhd'), hd = hija(k, 'mdia', 'hdlr'), sd = hija(k, 'mdia', 'minf', 'stbl', 'stsd'), q = L4(hd.a + 8), id = U(tk.a + (u[tk.a] ? 20 : 12)); if (q !== 'vide' && q !== 'soun') continue;
    P.set(id, { v: q === 'vide', w: U(tk.b - 8) / 65536, h: U(tk.b - 4) / 65536, esc: U(md.a + (u[md.a] ? 20 : 12)), entrada: u.slice(sd.a + 8, sd.a + 8 + U(sd.a + 8)), m: [], ini: null, t: 0, def: {} }); }
  if (mvex) for (const x of hijas(mvex.a, mvex.b)) if (x.t === 'trex' && P.has(U(x.a + 4))) P.get(U(x.a + 4)).def = { dur: U(x.a + 12), tam: U(x.a + 16), fl: U(x.a + 20) };
  for (const mo of moofs) { let sigue = mo.ini; for (const tr of hijas(mo.a, mo.b)) { if (tr.t !== 'traf') continue; const hd = hija(tr, 'tfhd'), f = U(hd.a) & 0xffffff, p = P.get(U(hd.a + 4)), d = { ...(p ? p.def : {}) }; let q = hd.a + 8, base = f & 0x20000 ? mo.ini : sigue; if (f & 1) { base = U8(q); q += 8; } if (f & 2) q += 4; if (f & 8) { d.dur = U(q); q += 4; } if (f & 16) { d.tam = U(q); q += 4; } if (f & 32) { d.fl = U(q); q += 4; }
    const td = hija(tr, 'tfdt'); if (p && td) { const t = u[td.a] ? U8(td.a + 4) : U(td.a + 4); if (p.ini === null) { p.ini = t; p.t = t; } else if (t > p.t && p.m.length) { p.m[p.m.length - 1].dur += t - p.t; p.t = t; } } let pos = base;
    for (const x of hijas(tr.a, tr.b)) { if (x.t !== 'trun') continue; const g = U(x.a) & 0xffffff, n = U(x.a + 4); let r = x.a + 8, f1 = null; if (g & 1) { pos = base + D.getInt32(r); r += 4; } if (g & 4) { f1 = U(r); r += 4; }
      for (let k = 0; k < n; k++) { let dur = d.dur || 0, tam = d.tam || 0, fl = k || f1 === null ? d.fl || 0 : f1, cts = 0; if (g & 256) { dur = U(r); r += 4; } if (g & 512) { tam = U(r); r += 4; } if (g & 1024) { const v = U(r); if (k || f1 === null) fl = v; r += 4; } if (g & 2048) { cts = D.getInt32(r); r += 4; }
        if (p) { if (pos + tam > u.length) return null; p.m.push({ d: u.subarray(pos, pos + tam), dur, cts, clave: !(fl & 0x10000) }); p.t += dur; } pos += tam; } }
    sigue = pos; } }
  const L = [...P.values()].filter((p) => p.m.length); for (const p of L) { if (!p.esc) return null; p.ini = p.ini || 0; const z = p.m.length - 1, neg = Math.min(0, ...p.m.map((x) => x.cts)); if (!p.m[z].dur) p.m[z].dur = z ? p.m[z - 1].dur : Math.round(p.esc / 30); if (neg) for (const x of p.m) x.cts -= neg; } return L.some((p) => p.v) ? L : null;
}
// ----- WebCodecs: de los trozos que salen del codificador a una pista
const COLOR = { p: { bt709: 1, bt470bg: 5, smpte170m: 6 }, t: { bt709: 1, smpte170m: 6, 'iec61966-2-1': 13 }, m: { rgb: 0, bt709: 1, bt470bg: 5, smpte170m: 6 } }, bytes = (x) => (x ? new Uint8Array(x.buffer || x, x.byteOffset || 0, x.byteLength) : null);
function pistaV(T, c, w, h) {                       // T: [{ d, t: µs, clave }], c: decoderConfig (con el avcC)
  const cs = c.colorSpace || {}, pr = COLOR.p[cs.primaries], tr = COLOR.t[cs.transfer], mx = COLOR.m[cs.matrix], ts = T.map((x) => Math.round(x.t * 0.09)), o = ts.slice().sort((a, b) => a - b), pre = Math.max(0, ...o.map((x, k) => x - ts[k]));
  const entrada = atomo('avc1', ceros(6), n2(1), ceros(16), n2(w), n2(h), n4(0x480000), n4(0x480000), ceros(4), n2(1), ceros(32), n2(24), [255, 255], atomo('avcC', bytes(c.description)), pr && tr && mx != null ? atomo('colr', letras('nclx'), n2(pr), n2(tr), n2(mx), [cs.fullRange ? 128 : 0]) : []);
  return { v: true, w, h, esc: 90000, entrada, ini: o[0], m: T.map((x, k) => ({ d: x.d, dur: k + 1 < o.length ? o[k + 1] - o[k] : 3000, cts: ts[k] + pre - o[k], clave: x.clave })) };
}
function pistaA(T, c, hz, bps) {                    // T: [{ d }] de 1.024 muestras, c: decoderConfig (con el AudioSpecificConfig)
  const asc = Array.from(bytes(c && c.description) || [0x12, 0x10]), des = (t, d) => [t, 0x80, 0x80, 0x80, d.length, ...d];
  const esds = atomoV('esds', 0, des(3, [0, 1, 0, ...des(4, [0x40, 0x15, 0, 24, 0, ...n4(bps), ...n4(bps), ...des(5, asc)]), ...des(6, [2])]));
  return { v: false, esc: hz, ini: 0, entrada: atomo('mp4a', ceros(6), n2(1), ceros(8), n2(2), n2(16), ceros(4), n4(hz * 65536), esds), m: T.map((x) => ({ d: x.d, dur: 1024, cts: 0, clave: true })) };
}
function doble(x) {                                 // de 22.050 a 44.100 Hz, sin ruidos raros arriba
  const n = x.length, y = new Float32Array(n * 2), J = 12, h = []; let s = 0; for (let j = 0; j < J; j++) { const a = j + 0.5, w = 0.5 + 0.5 * Math.cos(Math.PI * a / (J + 0.5)); h.push(Math.sin(Math.PI * a) / (Math.PI * a) * w); s += 2 * h[j]; } for (let j = 0; j < J; j++) h[j] /= s;
  for (let i = 0; i < n; i++) { y[2 * i] = x[i]; let v = 0; for (let j = 0; j < J; j++) v += h[j] * ((i - j >= 0 ? x[i - j] : 0) + (i + 1 + j < n ? x[i + 1 + j] : 0)); y[2 * i + 1] = v; } return y;
}
async function puedeWC(w, h) {                      // ¿sabe este navegador hacer H.264 y AAC por su cuenta?
  if (!window.VideoEncoder || !window.AudioEncoder || !window.VideoFrame || !window.AudioData) return null;
  try { const a = { codec: 'mp4a.40.2', sampleRate: 44100, numberOfChannels: 2, bitrate: 128000 }; if (!(await AudioEncoder.isConfigSupported(a)).supported) return null;
    for (const codec of ['avc1.42001f', 'avc1.42e01f', 'avc1.4d001f', 'avc1.640028']) { const v = { codec, width: w, height: h, bitrate: 2600000, framerate: 30, avc: { format: 'avc' } }; if ((await VideoEncoder.isConfigSupported(v)).supported) return { v, a }; } } catch (e) { /* no sabe */ } return null;
}
function grabaWC(q, S) {                            // q: lo de puedeWC() · S: la canción [izda, dcha] a 22.050. foto(lienzo, k) en cada fotograma k (a 30 por segundo) y, al acabar, fin() → los trozos del MP4
  const V = [], A = []; let cv = null, ca = null, mal = null, clave = -999; const saca = (L, pon) => (c, md) => { if (md && md.decoderConfig) pon(md.decoderConfig); const d = new Uint8Array(c.byteLength); c.copyTo(d); L.push({ d, t: c.timestamp, clave: c.type === 'key' }); };
  const ve = new VideoEncoder({ output: saca(V, (x) => { if (x.description) cv = x; }), error: (e) => { mal = e; } }), ae = new AudioEncoder({ output: saca(A, (x) => { if (x.description || !ca) ca = x; }), error: (e) => { mal = e; } }); ve.configure(q.v); ae.configure(q.a);
  const L = doble(S[0]), R = doble(S[1]), hz = q.a.sampleRate; for (let i = 0; i < L.length; i += hz) { const n = Math.min(hz, L.length - i), d = new Float32Array(2 * n); d.set(L.subarray(i, i + n)); d.set(R.subarray(i, i + n), n); const x = new AudioData({ format: 'f32-planar', sampleRate: hz, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round(i * 1e6 / hz), data: d }); ae.encode(x); x.close(); }
  return { foto(c, k) { if (mal || ve.state !== 'configured' || ve.encodeQueueSize > 15) return; const f = new VideoFrame(c, { timestamp: Math.round(k * 1e6 / 30), duration: 33333 }), es = k - clave >= 60; if (es) clave = k; ve.encode(f, { keyFrame: es }); f.close(); },
    async fin() { await Promise.all([ve.flush(), ae.flush()]); ve.close(); ae.close(); if (mal) throw mal; if (!cv || V.length < 30 || !A.length) throw new Error('vídeo a medias'); return mp4([pistaV(V, cv, q.v.width, q.v.height), pistaA(A, ca, hz, q.a.bitrate)]); },
    corta() { for (const x of [ve, ae]) try { if (x.state !== 'closed') x.close(); } catch (e) { /* ya cerrado */ } } };
}
/* ---------- 7. La ventana (#vi): el panel, tocar, grabar y mandar el vídeo. A: lo que pone la página (viApi() en index.html). */
const FEO = /(?:^|[^im])put[aoi]|cabron|gilip|maric(?:on|as?\b)|zorra|\bpollas?\b|\bcono\b|conazo|mierd|subnorm|retras|nazi|hitler|negrat|sudac|mongol\b|mongolo|follar|follad|violad|pedof|asesin/i;      // se mira sin tildes (la «ñ» tampoco la lleva)
const feo = (s) => FEO.test(s.normalize('NFD').replace(/[\u0300-\u036f]/g, ''));
const limpia = (s) => String(s || '').normalize('NFC').replace(/[^\p{L}\p{M}\s'.-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 22).trim();
function ventana(A) {
  const $ = (id) => document.getElementById(id), esc = A.esc, espera = () => new Promise((r) => setTimeout(r, 0));
  let B = null, bajando = null, M = null, AC = null, ult = '';                // ult: la última dedicatoria (solo mientras la página está abierta)
  const banco = () => bajando || (bajando = fetch('data/voz.json').then((r) => { if (!r.ok) throw new Error('voz ' + r.status); return r.json(); }).then((J) => (B = leeBanco(J)), (e) => { bajando = null; throw e; }));
  const di = (s) => { const v = $('vi-vivo'); if (v) v.textContent = s; };
  // con qué se graba: 1.º, la grabadora del navegador si hace H.264 con AAC (iPhone, Mac, Windows), que es lo que entiende todo el mundo; 2.º, si no, WebCodecs (Android); 3.º, lo que haya (se puede guardar, pero no se ofrece mandarlo)
  const BUENOS = ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4;codecs=avc1.4D401F,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2'], OTROS = ['video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  const tipo = (L) => { try { return window.MediaRecorder && HTMLCanvasElement.prototype.captureStream ? L.find((t) => MediaRecorder.isTypeSupported(t)) || '' : ''; } catch (e) { return ''; } }; let sinWC = false;
  const DENTRO = /; wv\)|FBAN|FBAV|Instagram|musical_ly|Bytedance|BytedanceWebview|TikTok/i.test(navigator.userAgent);      // el navegador de dentro de TikTok o Instagram: no deja guardar ni compartir archivos
  const url = () => location.href.split('#')[0] + '#villancico-' + M.c, texto = () => '🎄 El villancico de ' + M.n + ', cantado (fatal) por sus vecinos 🐑\n¿Y el de tu pueblo? Hay uno para cada uno de los 69.058: ' + url();
  const archivo = (ext) => 'villancico-' + (M.n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || M.c) + '.' + ext;

  function lienzo() { const c = $('vi-cv'); return c.getContext('2d'); }
  function compone(para) {                          // la letra y la escena (sin sonido): para el cartel de antes de empezar
    const F = para.replace(/^(?:el|la|los|las|mi|mis|tu|tus)\s+(?=\S)/i, ''); M.para = para; M.C = cancion({ n: M.n, c: M.c, caso: M.caso, dia: M.dia, para: F }); M.calma = A.calma; M.llueve = (M.caso === 'cayo' && ICO_L[M.dia]) || M.ico; M.sube = M.caso === 'cayo' && M.dia === 14;
    const f = M.fondo || (M.fondo = document.createElement('canvas')); f.width = W; f.height = H; const g = f.getContext('2d'); monta(g, M); fondo(g, M);
  }
  function dibuja(t) { const c = $('vi-cv'), g = lienzo(), k = c.width / W; g.setTransform(k, 0, 0, k, 0, 0); pinta(g, M, t); }
  function abre(i, deEnlace) {
    const p = A.pueblo(i); if (M) para(); M = { i, n: p.n, nombre: p.n, c: p.c, caso: p.caso, dia: p.dia, ico: p.ico, rot: p.rot, estado: 'inicio', deEnlace: !!deEnlace, A, video: null, raf: 0 };
    const flojo = (navigator.deviceMemory && navigator.deviceMemory <= 2) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2), c = $('vi-cv'); c.width = flojo ? 576 : 720; c.height = flojo ? 1024 : 1280; M.wc = tipo(BUENOS) || sinWC ? null : puedeWC(c.width, c.height);
    compone(ult); dibuja(0.9); panel(); banco().catch(() => {});
    const yo = M; if (document.fonts && document.fonts.load) document.fonts.load('900 40px Montserrat').then(() => { if (M === yo && M.estado === 'inicio') { compone(M.para); dibuja(0.9); } }, () => {});
  }
  let luz = null; const suelta = () => { const l = luz; luz = null; if (l) l.then((w) => w && w.release()).catch(() => {}); };
  function despierta(si) { suelta(); if (si && navigator.wakeLock) try { luz = navigator.wakeLock.request('screen').catch(() => null); } catch (e) { luz = null; } }   // que no se apague la pantalla a mitad: hay móviles que la apagan a los 30 s y la canción dura 36
  function para() {                                 // corta lo que esté sonando o grabando
    despierta(false); if (!M) return; if (M.raf) cancelAnimationFrame(M.raf); M.raf = 0; try { if (M.src) { M.src.onended = null; M.src.stop(); } } catch (e) { /* ya parado */ } M.src = null;
    if (M.wcg) { M.wcg.corta(); M.wcg = null; } if (M.rec) { const r = M.rec; M.rec = null; r.ondataavailable = r.onstop = null; try { if (r.state !== 'inactive') r.stop(); } catch (e) { /* nada */ } } if (M.video && M.video.url) URL.revokeObjectURL(M.video.url); M.video = null;
  }
  function cierra() { para(); M = null; $('vi-panel').innerHTML = ''; di(''); if (AC && AC.state === 'running') AC.suspend().catch(() => {}); }
  async function empieza() {
    const yo = M; if (!yo || yo.estado === 'prepara' || yo.estado === 'canta') return; const q = $('vi-para'), pa = limpia(q ? q.value : M.para);
    if (pa && feo(pa)) { const a = $('vi-aviso'); if (a) a.textContent = 'Eso no lo cantan: pon un nombre, «la abuela», «los primos»…'; return; }
    try { const X = window.AudioContext || window.webkitAudioContext; if (!AC) AC = new X(); if (navigator.audioSession) try { navigator.audioSession.type = 'playback'; } catch (e) { /* nada */ } if (AC.state !== 'running') AC.resume(); } catch (e) { AC = null; }   // en el mismo toque: si no, el móvil no deja sonar
    para(); ult = pa; yo.estado = 'prepara'; panel(); di('Los vecinos están afinando.'); compone(pa); dibuja(0.2); await espera();
    let S, hecho = 0; const total = yo.C.V.reduce((a, v) => a + v.length, 3), paso = () => { const b = $('vi-barra'); if (b) b.style.transform = 'scaleX(' + Math.min(1, ++hecho / total).toFixed(3) + ')'; return espera(); };
    try { await banco(); if (M !== yo) return; S = await suenaTodo(B, yo.C, () => { if (M !== yo) throw new Error('cerrado'); return paso(); }); } catch (e) { if (M !== yo) return; yo.estado = 'inicio'; yo.fallo = 'No se ha podido preparar la canción. Mira la conexión y prueba otra vez.'; panel(); if (window.console) console.error(e); return; }
    if (M !== yo) return; if (!AC) { yo.estado = 'inicio'; yo.fallo = 'Este navegador no deja poner sonido. Prueba en Chrome o Safari.'; panel(); return; }
    const n = S[0].length, b = AC.createBuffer(2, n, SR); b.getChannelData(0).set(S[0]); b.getChannelData(1).set(S[1]); try { if (AC.state !== 'running') await Promise.race([AC.resume(), new Promise((r) => setTimeout(r, 600))]); } catch (e) { /* nada */ } if (M !== yo) return;
    const src = AC.createBufferSource(); src.buffer = b; src.connect(AC.destination); yo.src = src; dibuja(0); const bueno = tipo(BUENOS), sabe = bueno || sinWC ? null : await yo.wc; if (M !== yo) return; if (sabe) try { yo.wcg = grabaWC(sabe, S); } catch (e) { yo.wcg = null; }
    const ti = yo.wcg ? '' : bueno || tipo(OTROS); yo.trozos = []; yo.k = -1;
    if (ti) try { const D = AC.createMediaStreamDestination(); src.connect(D); const st = $('vi-cv').captureStream(30); D.stream.getAudioTracks().forEach((t) => st.addTrack(t)); const r = new MediaRecorder(st, { mimeType: ti, videoBitsPerSecond: 2600000, audioBitsPerSecond: 128000 });
      r.ondataavailable = (ev) => { if (ev.data && ev.data.size) yo.trozos.push(ev.data); }; r.onstop = () => { st.getTracks().forEach((t) => t.stop()); if (M === yo) grabado(yo, ti); }; r.onerror = () => { yo.rec = null; }; r.start(); yo.rec = r; } catch (e) { yo.rec = null; }
    despierta(true); const t0 = AC.currentTime + 0.15; src.start(t0); yo.a0 = t0; yo.p0 = performance.now() + 150; yo.estado = 'canta'; yo.lst = -1; yo.dicho = -1; panel(); yo.raf = requestAnimationFrame(bucle);
  }
  function bucle() {
    const yo = M; if (!yo || yo.estado !== 'canta') return; yo.raf = requestAnimationFrame(bucle); const tp = (performance.now() - yo.p0) / 1000, er = AC.state === 'running' ? tp - (AC.currentTime - yo.a0) : 0; if (Math.abs(er) > 0.3) yo.p0 += er * 1000; else yo.p0 += er * 60;   // manda el reloj del sonido (que va a saltitos): el dibujo lo sigue, suave
    const t = Math.max(0, tp); if (yo.wcg && t < yo.C.dur) { const k = Math.floor(t * 30); if (k <= yo.k) return; yo.k = k; dibuja(k / 30); yo.wcg.foto($('vi-cv'), k); } else { if (t - yo.lst < 0.026 && t > 0) return; yo.lst = t; dibuja(Math.min(t, yo.C.dur)); }
    const L = yo.C.lineas; while (yo.dicho + 1 < L.length && L[yo.dicho + 1].t0 - 0.4 <= t) { yo.dicho++; di(L[yo.dicho].pal.join(' ')); }
    if (t >= yo.C.dur) { cancelAnimationFrame(yo.raf); yo.raf = 0; yo.estado = 'fin'; despierta(false); if (yo.wcg) { const g = yo.wcg; yo.wcg = null; yo.haciendo = true; g.fin().then((L) => listo(yo, new Blob(L, { type: 'video/mp4' }), true), () => { sinWC = true; listo(yo, null); }); } else if (yo.rec && yo.rec.state !== 'inactive') { yo.haciendo = true; yo.rec.stop(); } panel(); }
  }
  function grabado(yo, ti) {                        // lo de la grabadora del navegador: si es un MP4 a trozos, se rehace de una pieza y con su duración
    const mime = ti.split(';')[0], b = new Blob(yo.trozos, { type: mime }), bueno = BUENOS.includes(ti); yo.rec = null; yo.trozos = []; if (b.size < 60000) { listo(yo, null); return; } if (mime !== 'video/mp4') { listo(yo, b, false); return; }
    b.arrayBuffer().then((x) => { const P = aplana(new Uint8Array(x)); return P ? new Blob(mp4(P), { type: mime }) : b; }).catch(() => b).then((z) => listo(yo, z, bueno));
  }
  function listo(yo, b, bueno) {                    // el vídeo ya está: se queda en la memoria, para mandarlo o guardarlo
    if (M !== yo) return; yo.haciendo = false; if (b) { const n = archivo(b.type === 'video/mp4' ? 'mp4' : 'webm'); let f = null, puede = false; try { f = new File([b], n, { type: b.type }); puede = !!bueno && !!navigator.canShare && navigator.canShare({ files: [f] }); } catch (e) { puede = false; } yo.video = { f, url: URL.createObjectURL(b), puede, nombre: n }; } if (yo.estado === 'fin') panel();
  }
  function panel() {
    const P = $('vi-panel'); if (!M) return; const T = A.parte(M.n); let h = '';
    if (M.estado === 'canta') { P.hidden = true; P.innerHTML = ''; $('vi-cv').focus({ preventScroll: true }); return; }
    if (M.estado === 'prepara') h = '<h2 id="vi-t">Los vecinos están afinando…</h2><p class="vi-nota" aria-hidden="true">🎵 la, la, laaa 🎵</p><div class="vi-barra" aria-hidden="true"><i id="vi-barra"></i></div>';
    else if (M.estado === 'inicio') h = (M.fallo ? `<p class="mj-reto" role="status">${esc(M.fallo)}</p>` : '') + (M.corte ? '<p class="mj-nota">Se ha parado al salir de la página. ¿Otra vez?</p>' : '') + `<h2 id="vi-t">${M.deEnlace ? 'Te mandan el villancico de ' + T : 'El villancico de ' + T}</h2><p>Se lo cantan sus vecinos, y lo hacen <b>fatal</b>. Cada pueblo tiene el suyo: hay 69.058.</p>`
      + `<label class="vi-de" for="vi-para"><span>¿Para quién? <small>(también lo cantan)</small></span><input id="vi-para" type="text" maxlength="22" autocomplete="off" autocapitalize="sentences" spellcheck="false" enterkeyhint="go" placeholder="la abuela, los primos…" value="${esc(M.para || '')}"></label><button type="button" class="boton mj-ya" id="vi-ya">¡Que canten!</button><p class="aviso" id="vi-aviso" role="status"></p><p class="mj-letra">Gratis y con sonido: sube el volumen. Dura medio minuto y, al acabar, tienes el vídeo para WhatsApp, TikTok o historias.</p>`;
    else { const v = M.video;
      h = `<h2 id="vi-t">¡Bravo, ${T}!</h2><p>${M.caso === 'cayo' ? 'El pueblo cayó, pero la voz…' : 'Con esta voz, ni las catástrofes se acercan.'} Mándalo al grupo de la familia:</p>`
        + `<div class="fila">${v && v.puede ? '<button type="button" class="boton wa mj-reta" id="vi-manda">Mandar el vídeo</button>' : M.haciendo ? '<button type="button" class="boton wa mj-reta" disabled>Haciendo el vídeo…</button>' : v ? `<a class="boton mj-reta" id="vi-baja" href="${v.url}" download="${esc(v.nombre)}">Guardar el vídeo</a>` : '<button type="button" class="boton wa mj-reta" id="vi-enlace">Mándalo por WhatsApp</button>'}<button type="button" class="boton blanco" id="vi-otra">Otra vez</button></div>`
        + `<div class="fila vi-mas">${v && v.puede ? `<a class="chip" id="vi-baja" href="${v.url}" download="${esc(v.nombre)}">Guardar el vídeo</a>` : ''}${v ? '<button type="button" class="chip" id="vi-enlace">Mandar el enlace</button>' : ''}<button type="button" class="chip" id="vi-otro">El de otro pueblo</button></div><p class="aviso" id="vi-aviso" role="status"></p>`
        + (v && DENTRO ? '<p class="mj-letra">¿No se guarda? Estás dentro de otra app: abre loquepasahoy.es en Chrome o Safari y lo tendrás.</p>' : '') + A.compra(M.i) + '<p class="mj-letra">El vídeo se hace en tu móvil: ni se sube ni se guarda en ningún sitio.</p>'; }
    P.innerHTML = h; P.hidden = false; P.scrollTop = 0; const b = P.querySelector('#vi-ya, #vi-manda, .mj-reta'); if (b && M.estado !== 'prepara') b.focus({ preventScroll: true });
  }
  async function manda(soloEnlace) {
    const yo = M, av = $('vi-aviso'), txt = texto(), v = yo.video; const wa = () => { window.open('https://wa.me/?text=' + encodeURIComponent(txt), '_blank', 'noopener'); av.textContent = 'Se abre WhatsApp. Si no, este es el enlace: ' + url(); };
    if (!navigator.share) { wa(); return; }
    try { if (v && v.puede && !soloEnlace) await navigator.share({ files: [v.f], text: txt }); else await navigator.share({ text: txt }); } catch (e) { if (e && e.name === 'AbortError') return; if (v && v.puede && !soloEnlace) av.textContent = 'No se ha podido mandar el vídeo: prueba con «Guardar el vídeo» y mándalo desde la galería.'; else wa(); }
  }
  $('vi-panel').addEventListener('click', (ev) => { const b = ev.target.closest('button, a'); if (!b || !M) return;
    if (b.id === 'vi-ya') empieza(); else if (b.id === 'vi-otra') { para(); M.estado = 'inicio'; M.corte = false; M.fallo = ''; M.deEnlace = false; dibuja(0.9); panel(); } else if (b.id === 'vi-manda') manda(false); else if (b.id === 'vi-enlace') manda(true); else if (b.id === 'vi-otro') A.otro(); });
  $('vi-panel').addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && ev.target.id === 'vi-para') { ev.preventDefault(); empieza(); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden && M && (M.estado === 'canta' || M.estado === 'prepara')) { const yo = M; para(); M = Object.assign({}, yo, { estado: 'inicio', corte: true, video: null, src: null, rec: null, wcg: null, raf: 0 }); dibuja(0.9); panel(); } });   // si se cambia de app a mitad, el vídeo saldría roto: vuelta a empezar
  return { abre, cierra, estado: () => (M ? M.estado : ''), _: { pinta: (t) => dibuja(t), M: () => M } };
}
if (typeof window !== 'undefined') window.LQP_VILLANCICO = ventana;
if (typeof module !== 'undefined' && module.exports) module.exports = { SR, K, VOZ, leeBanco, pista, canta, letraDe, cancion, suenaTodo, silabasDe, cantable, regionDe, corto, rimaDe, palabras, feo, limpia, mp4, aplana, pistaV, pistaA, doble, CLASES, DIAS_L, OTRAS_L, ENPIE_L, GANA_L, QUIEN, VIVA, preDe, vRima };
})();

/* Adopta un pueblo (gratis, desde el 19-12-2026 y mientras dure el juego) · loquepasahoy.es
   Casi todos los pueblos han caído y mucha gente que ve los vídeos no es de España: aquí cualquiera se queda con uno de los que siguen en pie y lo lleva hasta la
   final. Se mira una tarjeta detrás de otra («Otro» o «¡Me lo quedo!»; también se arrastran), se lleva su certificado para presumir (una imagen, que se hace aquí y no
   se sube a ningún sitio) y, cada día, mira si el suyo ha aguantado; si cae, adopta otro. No es un producto: gratis, no da puntos, no cambia el sorteo ni lo salva.
   index.html solo descarga este archivo al abrir la ventana (adoAbre) y le presta lo suyo (adoApi): el estado del juego, los dibujos del mapa y los enlaces de
   siempre. Qué pueblos has adoptado se guarda solo en el navegador (index.html, adoMem); el nombre del certificado, en ningún sitio. Detalle, en web/LEEME.md. */
(function () {
'use strict';
const ESTILO = `
.ado-nota{padding:10px 12px;border:2px dashed var(--sol);border-radius:12px;background:rgba(11,23,54,.3);font-weight:700;font-size:15px;line-height:1.4}
.ado-mazo{position:relative;margin:2px 4px 12px}
.ado-mazo::before,.ado-mazo::after{content:'';position:absolute;inset:8px 6px -7px;border:var(--borde);border-radius:20px;background:#d8f3e8;transform:rotate(-2.2deg)}
.ado-mazo::after{inset:6px 4px -5px;background:#ffe9a8;transform:rotate(1.8deg)}
.ado-carta{position:relative;z-index:2;overflow:hidden;border:var(--borde);border-radius:20px;background:#fff;color:var(--tinta);box-shadow:0 5px 0 #05091c;touch-action:pan-y;-webkit-user-select:none;user-select:none;transition:transform .2s ease-out,opacity .2s}
.ado-carta:focus{outline:0}
.ado-carta:focus-visible{outline:3px solid var(--sol);outline-offset:3px;box-shadow:0 5px 0 #05091c}
.ado-mazo .ado-carta{cursor:grab}
.ado-carta.lleva{transition:none;cursor:grabbing}
.ado-carta.entra{animation:ado-entra .26s cubic-bezier(.2,1.3,.5,1)}
@keyframes ado-entra{from{transform:scale(.93) rotate(1.5deg);opacity:.4}}
.ado-foto{position:relative;height:176px;border-bottom:3px solid var(--tinta);background:#bfe6fb}
.ado-foto canvas{width:100%;height:100%;max-width:none}
.ado-pegata{position:absolute;left:10px;top:10px;padding:4px 11px 3px;border:2px solid var(--tinta);border-radius:999px;background:var(--tejado);color:#fff;font-weight:900;font-size:12px;letter-spacing:.07em;text-transform:uppercase;transform:rotate(-4deg);box-shadow:0 2px 0 var(--tinta)}
.ado-pegata.pie{background:var(--cesped);color:var(--tinta)}.ado-pegata.cae{background:var(--tinta)}.ado-pegata.gana{background:var(--brillo);color:var(--tinta)}
.ado-datos{position:relative;display:grid;gap:10px;justify-items:center;margin-top:-34px;padding:0 12px 13px}
.ado-datos .senal-cartel{min-width:150px;font-size:clamp(19px,5.9vw,27px);padding:8px 16px 7px}
.ado-datos .senal-prov{font-size:13.5px;text-align:center}
.ado-cifras{display:flex;justify-content:center;gap:6px;width:100%}
.ado-cifras li{flex:1 1 0;min-width:0;padding:6px 5px 6px;border:2px solid var(--tinta);border-radius:12px;background:#fff9ea;text-align:center;font-weight:700;font-size:12px;line-height:1.2;color:#3f4768}
.ado-cifras b{display:block;font-weight:900;font-size:20px;line-height:1.15;color:var(--tinta);font-variant-numeric:tabular-nums;white-space:nowrap}
.ado-camino{font-size:14.5px;line-height:1.4;letter-spacing:.03em;text-align:center}
.ado-camino small{display:block;font-weight:700;font-size:12px;letter-spacing:0;color:#3f4768}
.ado-di{position:absolute;z-index:3;top:54px;padding:5px 14px 4px;border:4px solid currentColor;border-radius:12px;background:rgba(255,255,255,.92);font-weight:900;font-size:26px;letter-spacing:.03em;opacity:0;pointer-events:none}
.ado-di.si{left:16px;color:#0d8a63;transform:rotate(-12deg)}.ado-di.no{right:16px;color:#d90f1e;transform:rotate(12deg)}
.ado-bot{position:sticky;z-index:4;bottom:-30px;display:flex;gap:10px;margin:0 -14px;padding:8px 14px 14px;background:linear-gradient(rgba(95,79,224,0),var(--suelo) 22%)}
.ado-bot .boton{min-height:56px;padding:0 12px;font-size:17px}
.ado-bot #ado-otro{flex:1 1 96px}.ado-bot #ado-quiero{flex:2 1 176px;background:#3ddc84}
.ado-bot svg{flex:none}
.ado-h{font-weight:900;font-size:24px;line-height:1.1;text-wrap:balance}
.ado-h:focus{outline:0;box-shadow:none}
.ado-p{margin-top:-5px;font-weight:600;font-size:15.5px;line-height:1.4}
.ado-acc{display:flex;flex-wrap:wrap;gap:8px}
.ado-acc .chip{flex:1 1 140px;padding:0 12px;font-size:14.5px}
.ado-caja{display:grid;grid-template-columns:minmax(0,1fr);gap:10px;border:var(--borde);border-radius:18px;padding:14px 12px;background:var(--carton);color:var(--tinta);box-shadow:0 5px 0 #05091c}
.ado-caja h3{font-weight:900;font-size:19px;line-height:1.15;text-wrap:balance}
.ado-pre{display:grid;grid-template-columns:104px minmax(0,1fr);gap:12px;align-items:center}
.ado-pre.gran{grid-template-columns:168px minmax(0,1fr);gap:16px;margin:3px 0 5px}
.ado-pre.gran .ado-mini{width:168px;height:210px}
.ado-caja .fila{gap:8px}.ado-caja .fila .chip{flex:1 1 130px;padding:0 10px}
.ado-mini{display:block;width:104px;height:130px;padding:0;border:2px solid var(--tinta);border-radius:8px;background:#fff9ea;overflow:hidden;cursor:zoom-in;transform:rotate(-3deg);box-shadow:0 3px 0 var(--tinta)}
.ado-mini img{width:100%;height:100%;object-fit:cover}
.ado-de{display:grid;gap:5px}
.ado-de>span{font-weight:800;font-size:15px;line-height:1.25}
.ado-de small{font-weight:600;font-size:12.5px;color:#3f4768}
.ado-de input{width:100%;min-width:0;height:46px;margin:0;border:var(--borde);border-radius:12px;padding:0 12px;font-weight:700;font-size:16px;color:var(--tinta);background:#fff;-webkit-appearance:none;appearance:none}
.ado-de input::placeholder{color:#6a7190;font-weight:600;opacity:1}
.ado-de input:focus-visible{outline:3px solid var(--sol);outline-offset:0;box-shadow:none}
.ado-caja .boton.wa,.ado-caja .boton.todo{width:100%;min-height:52px;padding:6px 14px;line-height:1.2;text-align:center}
.ado-caja .chip{min-height:42px;font-size:14.5px;text-decoration:none}
.ado-caja .aviso{font-weight:700;font-size:14px;line-height:1.4;color:#2f3759;overflow-wrap:anywhere}
.ado-caja .aviso:empty,.ado-bot+.aviso:empty{display:none}
.ado-filas{display:grid;gap:8px}
.ado-op{display:grid;grid-template-columns:66px minmax(0,1fr) auto;gap:10px;align-items:center;width:100%;min-height:64px;margin:0;padding:6px 9px 6px 6px;border:2px solid var(--tinta);border-radius:13px;background:#fff;color:var(--tinta);font:inherit;text-align:left;text-decoration:none;cursor:pointer;box-shadow:0 3px 0 var(--tinta);-webkit-tap-highlight-color:transparent}
.ado-op:hover{background:#fff6cf}
.ado-op:active{transform:translateY(2px);box-shadow:0 1px 0 var(--tinta)}
.ado-op:focus-visible{outline:3px solid var(--sol);outline-offset:2px}
.ado-op canvas,.ado-op svg.ado-ico{width:66px;height:50px;border-radius:8px;background:radial-gradient(ellipse 80% 30% at 50% 82%,#9ddc8f 0 98%,transparent 100%),#e3f6fd}
.ado-op span{min-width:0;font-weight:900;font-size:15.5px;line-height:1.18;overflow-wrap:break-word}
.ado-op small{display:block;margin-top:2px;font-weight:600;font-size:12.8px;line-height:1.3;color:#3f4768}
.ado-op .precio{font-size:13.5px;padding:4px 8px 3px;text-align:center}
.ado-op.libre{background:#e9fbf3}.ado-op.libre .precio{background:var(--cesped)}
.ado-mas{font-size:14.5px;line-height:1.4;font-weight:600}.ado-mas a{font-weight:800;text-underline-offset:3px}
.ado-com{display:grid;gap:9px;padding:11px 11px 12px;border:2px dashed #9aa2bd;border-radius:13px;background:#fff}
.ado-com output{display:block;padding:10px 12px;border:2px solid var(--tinta);border-radius:11px;background:#fff9dd;font-weight:800;font-size:15.5px;line-height:1.35;overflow-wrap:anywhere;-webkit-user-select:all;user-select:all}
.ado-com p{font-size:14px;line-height:1.4;font-weight:600}
.ado-com .boton{min-height:46px;padding:0 22px}
.ado-letra{font-size:12.5px;line-height:1.45;color:#3f4768}
.ado-antes{display:grid;gap:4px;font-size:14.5px;line-height:1.4;font-weight:600}
.ado-antes b{font-weight:900}
.ado-grande{position:fixed;inset:0;z-index:120;display:grid;place-items:center;align-content:center;gap:12px;padding:14px;background:rgba(5,9,28,.93)}
.ado-grande img{width:auto;max-width:100%;height:auto;max-height:calc(100vh - 150px);max-height:calc(100dvh - 150px);border:3px solid #fff;border-radius:12px}
.ado-grande .fila{justify-content:center}
.ado-amor{position:absolute;inset:0;z-index:6;overflow:visible;pointer-events:none}
.ado-amor i{position:absolute;left:50%;top:40%;width:26px;height:24px;margin:-12px 0 0 -13px;background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 26 24'%3E%3Cpath d='M13 22.2C5 16.2 1.6 12.2 1.6 7.7a6 6 0 0 1 11.4-2.5 6 6 0 0 1 11.4 2.5c0 4.500-3.400 8.500-11.400 14.500z' fill='%23ff2e4d' stroke='%230b1736' stroke-width='2' stroke-linejoin='round'/%3E%3C/svg%3E") center/contain no-repeat;opacity:0;animation:ado-amor 1.15s cubic-bezier(.15,.7,.4,1) var(--d,0s)}
@keyframes ado-amor{0%{opacity:0;transform:scale(.3)}12%{opacity:1}70%{opacity:1}100%{opacity:0;transform:translate(var(--x),var(--y)) rotate(var(--g)) scale(1.15)}}
@media (max-width:359px){.ado-foto{height:150px}.ado-pre{grid-template-columns:84px minmax(0,1fr)}.ado-mini{width:84px;height:105px}.ado-pre.gran{grid-template-columns:128px minmax(0,1fr);gap:12px}.ado-pre.gran .ado-mini{width:128px;height:160px}.ado-op{grid-template-columns:54px minmax(0,1fr) auto;gap:8px}.ado-op canvas,.ado-op svg.ado-ico{width:54px;height:41px}.ado-op span{font-size:14.5px}.ado-cifras{gap:5px}.ado-cifras li{padding:5px 2px 6px;font-size:11px}.ado-cifras b{font-size:16.5px;letter-spacing:-.02em}.ado-acc .chip{flex-basis:130px;padding:0 6px;font-size:13px}.ado-acc .boton{font-size:15px;padding:0 10px}.ado-bot{margin:0 -10px;padding:8px 10px 12px;bottom:-26px}.ado-bot .boton{font-size:15.5px;padding:0 8px}}
@media (min-width:640px){.ado-foto{height:230px}.ado-op .precio{font-size:14.5px}}
@media (prefers-reduced-motion:reduce){.ado-carta,.ado-carta.entra{transition:none;animation:none}.ado-amor{display:none}}`;

const GALICIA = { 15: 1, 27: 1, 32: 1, 36: 1 };
const ROJO = '#d90f1e', TINTA = '#0b1736', DENTRO = /; wv\)|FBAN|FBAV|Instagram|musical_ly|Bytedance|TikTok/i.test(navigator.userAgent);   // el navegador de dentro de TikTok o Instagram: a veces no deja guardar ni compartir archivos
const CORAZON = '<svg width="21" height="19" viewBox="0 0 26 24" aria-hidden="true"><path d="M13 22.200C5 16.200 1.600 12.200 1.600 7.700a6 6 0 0 1 11.400-2.500 6 6 0 0 1 11.400 2.500c0 4.500-3.400 8.500-11.400 14.500z" fill="#ff2e4d" stroke="#0b1736" stroke-width="2" stroke-linejoin="round"/></svg>';
const ESCUDO = '<svg class="ado-ico" viewBox="0 0 66 50" aria-hidden="true"><path d="M33 6.500l14.500 4.600v11.200c0 9.700-6 16.600-14.500 20.700-8.500-4.100-14.500-11-14.500-20.700V11.100z" fill="#2d7ff9" stroke="#0b1736" stroke-width="2.600" stroke-linejoin="round"/><path d="M33 6.500l14.500 4.600v11.200c0 9.700-6 16.600-14.500 20.700z" fill="#1c63d1" stroke="#0b1736" stroke-width="2.600" stroke-linejoin="round"/><path d="M26.300 24.200l5 5 9-10" fill="none" stroke="#fff" stroke-width="3.600" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const PROMESAS = (navidad) => ['Mirar cada día si sigue en pie.', navidad ? 'Presumir de él en la cena de Nochebuena.' : 'Presumir de él delante de la familia.', 'Llevarle flores si cae.'];

function ventana(A) {
  const $ = A.$, esc = A.esc, parte = A.parte, miles = A.miles;
  let V = null, HAB = null, pideHab = null;          // lo que se ve · los vecinos de cada pueblo ({código: cuántos}) · la descarga
  let IMG = null, imgT = 0;                          // el certificado: { de, url, file } · el temporizador que lo rehace mientras se escribe el nombre
  { const s = document.createElement('style'); s.textContent = ESTILO; document.head.appendChild(s); }

  const P = (i) => A.pueblo(i), nom = (i) => P(i).n, cats = (n) => (n === 1 ? 'una catástrofe' : miles(n) + ' catástrofes');
  const hab = (i) => { const n = HAB ? HAB[P(i).c] : null; return typeof n === 'number' ? n : null; };
  const di = (m) => { const v = $('ado-vivo'); if (v) { v.textContent = ''; setTimeout(() => { v.textContent = m; }, 60); } };
  function vecinos() {                               // data/vecinos.json: solo hace falta aquí. Si no llega, las tarjetas no dicen cuánta gente vive, y ya está
    if (!pideHab) pideHab = fetch('data/vecinos.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({})).then((j) => { HAB = j && typeof j === 'object' ? j : {}; });
    return pideHab;
  }

  /* ---------- las tarjetas: los que siguen en pie, barajados */
  const RARO = /pol[ií]gono|urbanizaci|residencial|parque empresarial|centro comercial/i;
  function baraja() {                                // primero, los de uno a sesenta vecinos (los que más lo necesitan); luego, los demás
    const M = A.mio(), ya = M && M.i >= 0 && !M.cae ? M.i : -1, L = [];
    for (const i of A.enPieL()) if (i !== ya && i !== A.guardado() && !RARO.test(nom(i))) L.push(i);
    for (let k = L.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)), x = L[k]; L[k] = L[j]; L[j] = x; }
    if (!HAB) return L; const pocos = (i) => { const n = hab(i); return n >= 1 && n <= 60; };
    return L.filter(pocos).concat(L.filter((i) => !pocos(i)));
  }
  function cifras(i, X) {                            // los tres datos de la tarjeta
    const n = hab(i), L = [], g = A.guardado();
    if (n != null) L.push([miles(n), n === 1 ? 'vecino' : n ? 'vecinos' : 'vecinos: solo te tiene a ti']);
    if (X) { L.push([miles(X.n), X.n === 1 ? 'catástrofe contigo' : 'catástrofes contigo']); if (!X.cae && !X.gana) L.push([miles(A.enPie()), 'siguen en pie']); else if (X.cae) L.push(['Día ' + X.cae, 'cuando cayó']); }
    else { L.push([miles(A.dia()), A.dia() === 1 ? 'catástrofe aguantada' : 'catástrofes aguantadas']); if (g != null && g >= 0 && g !== i) L.push([A.km(g, i), 'de ' + nom(g)]); else L.push([miles(A.enPie()), 'siguen en pie']); }
    return '<ul class="ado-cifras">' + L.map(([a, b]) => `<li><b>${esc(a)}</b>${parte(b)}</li>`).join('') + '</ul>';
  }
  function cartel(i, e) { const t = P(i), largo = t.n.length; return `<div class="senal" data-e="${e}"><div class="senal-cartel" id="ado-n"${largo > 20 ? ` style="font-size:${largo > 34 ? 16 : 18.5}px"` : ''}>${parte(t.n)}</div><div class="senal-prov">${parte(A.donde(t))}</div></div>`; }
  function carta(i) {                                // una tarjeta para elegir
    const c = A.camino(P(i).c);
    return `<article class="ado-carta" id="ado-carta" tabindex="-1" aria-labelledby="ado-n"><div class="ado-foto"><canvas id="ado-cv" aria-hidden="true"></canvas><span class="ado-pegata">En adopción</span></div>`
      + `<div class="ado-datos">${cartel(i, 'enpie')}${cifras(i, null)}${c ? `<p class="ado-camino" aria-hidden="true"><small>Esto es lo que le ha caído encima:</small>${c}</p>` : ''}</div>`
      + '<span class="ado-di si" aria-hidden="true">¡MÍO!</span><span class="ado-di no" aria-hidden="true">OTRO</span></article>';
  }

  /* ---------- el dibujo: un valle con su casita tal y como está en el mapa; en Galicia, con su hórreo y su orvallo */
  function horreo(g, x, y, u, vuelta) {              // y: el suelo · u: lo que mide de alto
    g.save(); g.translate(x, y); if (vuelta) g.scale(-1, 1); g.lineJoin = 'round'; g.lineWidth = Math.max(1, u * 0.045); g.strokeStyle = TINTA;
    for (const k of [-0.46, 0.46]) { g.fillStyle = '#cfd6df'; g.beginPath(); g.rect(k * u - u * 0.07, -u * 0.36, u * 0.14, u * 0.36); g.fill(); g.stroke(); g.beginPath(); g.rect(k * u - u * 0.15, -u * 0.42, u * 0.3, u * 0.07); g.fill(); g.stroke(); }
    g.fillStyle = '#e7dcc3'; g.beginPath(); g.rect(-u * 0.66, -u * 0.83, u * 1.32, u * 0.41); g.fill(); g.stroke();
    g.strokeStyle = '#a67c45'; g.lineWidth = Math.max(0.8, u * 0.035); g.beginPath(); for (let k = -0.54; k <= 0.55; k += 0.12) { g.moveTo(k * u, -u * 0.78); g.lineTo(k * u, -u * 0.47); } g.stroke(); g.strokeStyle = TINTA; g.lineWidth = Math.max(1, u * 0.045);
    g.fillStyle = '#e2603a'; g.beginPath(); g.moveTo(-u * 0.78, -u * 0.82); g.lineTo(-u * 0.6, -u * 1.1); g.lineTo(u * 0.6, -u * 1.1); g.lineTo(u * 0.78, -u * 0.82); g.closePath(); g.fill(); g.stroke();
    g.lineWidth = Math.max(1, u * 0.055); g.lineCap = 'round'; g.beginPath(); g.moveTo(-u * 0.56, -u * 1.12); g.lineTo(-u * 0.56, -u * 1.36); g.moveTo(-u * 0.64, -u * 1.28); g.lineTo(-u * 0.48, -u * 1.28); g.moveTo(u * 0.56, -u * 1.12); g.lineTo(u * 0.56, -u * 1.25); g.stroke(); g.restore();
  }
  function pino(g, x, y, u) {
    g.lineJoin = 'round'; g.lineWidth = Math.max(1, u * 0.04); g.strokeStyle = TINTA; g.fillStyle = '#8a5a2b'; g.beginPath(); g.rect(x - u * 0.05, y - u * 0.22, u * 0.1, u * 0.22); g.fill(); g.stroke();
    g.fillStyle = '#1f8a4c'; for (const [a, b, c] of [[0.3, 0.16, 0.62], [0.24, 0.4, 0.82], [0.17, 0.64, 1]]) { g.beginPath(); g.moveTo(x - u * a, y - u * b); g.lineTo(x, y - u * c); g.lineTo(x + u * a, y - u * b); g.closePath(); g.fill(); g.stroke(); }
  }
  function nube(g, x, y, r) { g.beginPath(); g.arc(x, y, r, 0, 6.3); g.arc(x + r * 1.1, y - r * 0.35, r * 1.15, 0, 6.3); g.arc(x + r * 2.3, y, r * 0.95, 0, 6.3); g.rect(x, y, r * 2.3, r * 0.95); g.fill(); }
  function escena(g, W, H, i, amor, base, talla) {   // pinta en (0, 0)–(W, H); amor: con el corazón de «adoptado» junto al tejado · base: a qué altura pisa la casita (en partes de H) · talla: lo que mide
    const t = P(i), e = A.est(i), cae = e === 2, gal = GALICIA[t.c.slice(0, 2)], u = H / 176;
    let s = (+t.c.slice(-9) % 2147483646) + 1; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let k = 0; k < 7; k++) r();   // el mismo valle para el mismo pueblo
    const c = g.createLinearGradient(0, 0, 0, H); c.addColorStop(0, cae ? '#4f4c93' : '#7fcaf3'); c.addColorStop(0.75, cae ? '#b9a7dd' : '#e6f6ff'); g.fillStyle = c; g.fillRect(0, 0, W, H);
    if (cae) { g.fillStyle = '#ffe9a8'; g.beginPath(); g.arc(W * 0.82, H * 0.2, 15 * u, 0, 6.3); g.fill(); }
    g.fillStyle = cae ? 'rgba(255,255,255,.28)' : 'rgba(255,255,255,.92)'; const n1 = r(), n2 = r(); nube(g, W * (0.03 + 0.12 * n1), H * 0.3, 10 * u); nube(g, W * (0.6 + 0.14 * n2), H * (0.14 + 0.1 * n1), 12 * u);
    const monte = (col, y0, alto, f) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, H); g.lineTo(0, y0); for (let k = 0; k <= 24; k++) { const x = (k / 24) * W; g.lineTo(x, y0 - alto * (0.5 + 0.5 * Math.sin(k / 24 * f + n1 * 6)) - alto * 0.3 * Math.sin(k / 24 * f * 2.3 + n2 * 6)); } g.lineTo(W, H); g.closePath(); g.fill(); };
    monte(cae ? '#7d6fb5' : '#9edcbf', H * (base - 0.2), H * 0.2, 5.2); monte(cae ? '#5d5796' : '#58bd86', H * (base - 0.1), H * 0.16, 7.4);
    const izq = r() < 0.5, px = [0.09, 0.2, 0.8, 0.92];
    for (const k of px) { const a = k < 0.5; if (gal && a === izq) continue; pino(g, W * (k + (r() - 0.5) * 0.04), H * (base + 0.01 + r() * 0.04), H * (0.3 + r() * 0.14)); }
    const suelo = () => { g.beginPath(); g.moveTo(-10, H * (base + 0.05)); g.quadraticCurveTo(W / 2, H * (base - 0.12), W + 10, H * (base + 0.05)); };   // la loma de la casita
    suelo(); g.lineTo(W + 10, H + 10); g.lineTo(-10, H + 10); g.closePath(); g.fillStyle = cae ? '#6f8f6a' : '#3fbf6b'; g.fill(); suelo(); g.lineWidth = 2.6 * u; g.strokeStyle = TINTA; g.stroke();
    if (gal) horreo(g, W * (izq ? 0.15 : 0.85), H * (base + 0.035), H * 0.28, !izq);
    g.fillStyle = cae ? '#a99a82' : '#f0d9a0'; g.beginPath(); g.moveTo(W / 2 - 5 * u, H * (base - 0.02)); g.quadraticCurveTo(W / 2 - 2 * u, H * (base + 0.08), W / 2 - 24 * u, H + 4); g.lineTo(W / 2 + 14 * u, H + 4); g.quadraticCurveTo(W / 2 + 12 * u, H * (base + 0.08), W / 2 + 5 * u, H * (base - 0.02)); g.closePath(); g.fill();   // el camino
    const h = A.casita(g, i, W / 2, H * base, W * 0.6, H * (base - 0.04), H * talla);
    if (amor && !cae) A.corazon(g, W / 2 + h * 0.78, H * base - h * 1.22, 13 * u);
    if (gal && !cae) { g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1.3 * u; g.lineCap = 'round'; g.beginPath(); for (let k = 0; k < 26; k++) { const x = r() * W, y = r() * H * 0.8; g.moveTo(x, y); g.lineTo(x - 3 * u, y + 9 * u); } g.stroke(); }   // el orvallo
  }
  function pintaFoto() {                             // el dibujo de la tarjeta, al tamaño que tenga en pantalla
    const c = $('ado-cv'); if (!c || !V || V.i < 0) return; const r = c.getBoundingClientRect(), W = r.width || 350, H = r.height || 176, d = Math.min(3, window.devicePixelRatio || 1);
    c.width = Math.round(W * d); c.height = Math.round(H * d); const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); escena(g, W, H, V.i, V.vista === 'mio', 0.745, 0.4);
  }

  /* ---------- el certificado de adopción (1080 × 1350, como la postal) */
  function redondo(g, txt, x, y, r, a0, px) {        // un texto alrededor del sello
    g.save(); g.translate(x, y); g.font = '900 ' + px + 'px Montserrat, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const T = [...txt], an = T.map((c) => g.measureText(c).width + px * 0.1), tot = an.reduce((a, b) => a + b, 0); let a = a0 - tot / r / 2;
    T.forEach((c, k) => { a += an[k] / r / 2; g.save(); g.rotate(a); g.translate(0, -r); g.fillText(c, 0, 0); g.restore(); a += an[k] / r / 2; }); g.restore();
  }
  function certificado(c, X, nombre) {
    const W = 1080, H = 1350, MX = W / 2, t = X.t, i = X.i, cae = !!X.cae, J = A.J(), pT = A.pT, caja = A.caja; c.width = W; c.height = H; const g = c.getContext('2d');
    A.con(g, () => {
      g.fillStyle = TINTA; g.fillRect(0, 0, W, H); g.fillStyle = '#fff9ea'; caja(22, 22, W - 44, H - 44, 44); g.fill();
      g.lineWidth = 9; g.strokeStyle = '#ffc526'; caja(42, 42, W - 84, H - 84, 30); g.stroke(); g.lineWidth = 3; g.strokeStyle = TINTA; caja(52, 52, W - 104, H - 104, 24); g.stroke();
      for (const [x, y] of [[52, 52], [W - 52, 52], [52, H - 52], [W - 52, H - 52]]) { g.beginPath(); g.arc(x, y, 30, 0, 6.3); g.fillStyle = '#ffd43b'; g.fill(); g.lineWidth = 5; g.strokeStyle = TINTA; g.stroke(); A.corazon(g, x, y + 1, 12); }
      // cabecera
      g.beginPath(); g.arc(134, 122, 38, 0, 6.3); g.fillStyle = '#ffd43b'; g.fill(); g.lineWidth = 4; g.strokeStyle = TINTA; g.stroke(); g.beginPath(); g.arc(157, 108, 7, 0, 6.3); g.fillStyle = '#ff2e4d'; g.fill();
      pT('LQP', 131, 132, 27, 900, TINTA); pT('LO QUE PASA', 188, 132, 29, 900, TINTA, 'left'); pT('EL ÚLTIMO PUEBLO EN PIE', W - 98, 131, 23, 800, ROJO, 'right');
      if (J.demo) { g.fillStyle = ROJO; g.fillRect(0, 0, W, 44); pT('VISTA DE PRUEBA · DATOS INVENTADOS', MX, 31, 24, 900, '#fff'); }
      let y = 178; const AN = W - 200;
      for (const l of ['CERTIFICADO', 'DE ADOPCIÓN']) { const z = Math.min(103, Math.floor(AN * 100 / A.pMide(l, 100, 900))); pT(l, MX, y + z * 0.8, z, 900, '#ffd43b', 'center', z * 0.15, z * 0.07); y += z * 1.15; }
      y += 4; const quien = nombre ? nombre.toLocaleUpperCase('es') : '', varios = /^(?:los|las|nosotros|nosotras)\s|\s(?:y|e)\s/i.test(nombre + ' ');   // «Marta ha…», «Los primos han…», «Marta y Luis han…»
      const frase = X.gana ? (quien ? quien + (varios ? ' ADOPTARON AL GANADOR' : ' ADOPTÓ AL GANADOR') : 'YO ADOPTÉ AL GANADOR') : cae ? (quien ? quien + (varios ? ' ADOPTARON A' : ' ADOPTÓ A') : 'YO ADOPTÉ A') : quien ? quien + (varios ? ' HAN' : ' HA') + ' ADOPTADO A' : X.n ? 'HE ADOPTADO A' : 'ACABO DE ADOPTAR A';
      const fz = Math.min(36, Math.floor(AN * 36 / A.pMide(frase, 36, 800))); pT(frase, MX, y + 32, fz, 800, TINTA); y += 56;
      // el cartel de entrada al pueblo (tachado si ha caído) y dónde está
      const NOM = t.n.toLocaleUpperCase('es'), f1 = Math.min(92, Math.floor(92 * (AN - 110) / A.pMide(NOM, 92, 900))), [L, ns] = f1 >= 58 ? [[NOM], f1] : A.ajusta(NOM, AN - 110, 64, 30, 900), lh = ns * 1.05, sh = L.length * lh + 52, sw = Math.min(AN, Math.max(430, Math.max(...L.map((l) => A.pMide(l, ns, 900))) + 104)), sx = MX - sw / 2;
      g.fillStyle = 'rgba(11,23,54,.25)'; caja(sx - 4, y + 8, sw + 8, sh + 6, 24); g.fill(); g.fillStyle = X.gana ? TINTA : ROJO; caja(sx, y, sw, sh, 20); g.fill(); g.fillStyle = X.gana ? '#ffd43b' : '#fff'; caja(sx + 14, y + 14, sw - 28, sh - 28, 9); g.fill();
      if (cae) { g.save(); caja(sx + 14, y + 14, sw - 28, sh - 28, 9); g.clip(); g.strokeStyle = ROJO; g.lineWidth = 17; g.beginPath(); g.moveTo(sx, y + sh); g.lineTo(sx + sw, y); g.stroke(); g.restore(); }
      L.forEach((l, k) => { const ly = y + 26 + k * lh + ns * 0.865; if (cae) { g.font = '900 ' + ns + 'px Montserrat, sans-serif'; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = ns * 0.16; g.strokeStyle = '#fff'; g.strokeText(l, MX, ly); } pT(l, MX, ly, ns, 900, '#101014'); });
      y += sh + 16; const pv = A.donde(t), pz = Math.min(30, Math.floor(30 * (AN - 60) / A.pMide(pv, 30, 700))), pw = A.pMide(pv, pz, 700) + 46; g.fillStyle = '#0a56b0'; caja(MX - pw / 2, y, pw, 48, 10); g.fill(); pT(pv, MX, y + 34, pz, 700, '#fff'); y += 66;
      // el pie y las promesas, de abajo arriba; el dibujo, en el hueco
      const pieT = H - 92 - 108, PR = PROMESAS(A.navidad()), prT = pieT - 22 - PR.length * 44, ph = Math.max(180, prT - 58 - y), px = 100, pa = W - 200;
      g.save(); caja(px, y, pa, ph, 22); g.clip(); g.translate(px, y); escena(g, pa, ph, i, true, 0.84, 0.47); g.restore(); g.lineWidth = 7; g.strokeStyle = TINTA; caja(px, y, pa, ph, 22); g.stroke();
      const n = hab(i), dato = (n == null ? '' : (n === 1 ? '1 VECINO' : n ? miles(n) + ' VECINOS' : 'SIN VECINOS')) + (n == null ? '' : ' · ') + (X.gana ? '' : cae ? 'AGUANTÓ ' : '') + (cae ? miles(X.cae - 1) : miles(A.dia())) + (cae && X.cae === 2 ? ' CATÁSTROFE' : ' CATÁSTROFES') + (cae ? '' : ' AGUANTADAS');
      const dz = Math.min(24, Math.floor(24 * 590 / A.pMide(dato, 24, 900))), dw = A.pMide(dato, dz, 900) + 40; g.fillStyle = '#ffd43b'; caja(px + 22, y + ph - 26, dw, 46, 23); g.fill(); g.lineWidth = 5; g.stroke(); pT(dato, px + 22 + dw / 2, y + ph + 6, dz, 900, TINTA);   // a la izquierda: a la derecha va el sello
      pT((cae ? 'Y ' + (quien ? (varios ? 'PROMETIERON' : 'PROMETIÓ') : 'PROMETÍ') : 'Y ' + (quien ? (varios ? 'PROMETEN' : 'PROMETE') : 'PROMETO')) + ':', 106, prT - 5, 21, 900, '#3f4768', 'left');
      PR.forEach((l, k) => { const ly = prT + 22 + k * 44; g.beginPath(); g.arc(122, ly, 16, 0, 6.3); g.fillStyle = '#19c592'; g.fill(); g.lineWidth = 4; g.strokeStyle = TINTA; g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 5; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(115, ly); g.lineTo(120, ly + 6); g.lineTo(130, ly - 6); g.stroke(); pT(l, 152, ly + 10, 27, 800, TINTA, 'left'); });
      // el sello: cómo va hoy
      const sxx = W - 186, syy = prT + 38, R = 96; g.save(); g.translate(sxx, syy); g.rotate(-0.22); g.fillStyle = 'rgba(255,249,234,.93)'; g.beginPath(); g.arc(0, 0, R + 7, 0, 6.3); g.fill(); g.globalAlpha = 0.92; g.strokeStyle = g.fillStyle = cae ? TINTA : ROJO; g.lineWidth = 7; g.beginPath(); g.arc(0, 0, R, 0, 6.3); g.stroke(); g.lineWidth = 3; g.beginPath(); g.arc(0, 0, R - 30, 0, 6.3); g.stroke();
      redondo(g, 'LOQUEPASAHOY.ES', 0, 0, R - 15.5, 0, 17.5); redondo(g, '★ ★ ★', 0, 0, R - 15.5, Math.PI, 15);
      const st = X.gana ? ['HA', 'GANADO'] : cae ? ['CAYÓ', 'DÍA ' + X.cae] : ['EN PIE', 'DÍA ' + A.dia()], col = cae ? TINTA : ROJO; st.forEach((l, k) => pT(l, 0, k ? 26 : -4, Math.min(30, Math.floor(106 * 30 / A.pMide(l, 30, 900))), 900, col)); g.restore();
      g.fillStyle = TINTA; caja(86, pieT + 8, W - 172, 108, 24); g.fill(); g.fillStyle = '#ffd43b'; caja(86, pieT, W - 172, 108, 24); g.fill(); g.lineWidth = 5; g.strokeStyle = TINTA; g.stroke();
      pT(X.gana ? 'El último pueblo en pie de España, en' : '¿Te has quedado sin pueblo? Adopta el tuyo, gratis, en', MX, pieT + 40, 27, 800, TINTA); pT('loquepasahoy.es', MX, pieT + 90, 52, 900, TINTA);
    });
  }
  const limpia = (s) => String(s || '').replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 22);
  const archivo = (X) => 'certificado-de-adopcion-' + (A.norm(X.t.n).replace(/ /g, '-').slice(0, 40) || X.t.c) + '.jpg';
  function haceImg(ya) {                             // (re)hace el certificado: al momento o un poco después de cada letra del nombre
    clearTimeout(imgT); const X = A.mio(); if (!V || V.vista !== 'mio' || !X || X.i < 0) return;
    const nombre = limpia(V.nombre), de = [X.t.c, X.cae, X.gana ? 1 : 0, A.dia(), nombre, HAB ? 1 : 0, A.J().demo ? 1 : 0].join('|'); if (IMG && IMG.de === de) { ponImg(); return; }
    imgT = setTimeout(() => { const c = document.createElement('canvas'); certificado(c, X, nombre); if (!c.toBlob) return;
      c.toBlob((b) => { if (!b) return; if (IMG) URL.revokeObjectURL(IMG.url); let f = null; try { f = new File([b], archivo(X), { type: 'image/jpeg' }); } catch (e) { /* sin File: se manda el enlace */ } IMG = { de, url: URL.createObjectURL(b), f }; ponImg(); }, 'image/jpeg', 0.9); }, ya ? 0 : 260);
  }
  function ponImg() { const m = $('ado-img'), G = document.querySelector('.ado-grande img'), b = $('ado-baja'); if (!IMG) return; if (m && m.src !== IMG.url) m.src = IMG.url; if (G) G.src = IMG.url; if (b) { const X = A.mio(); b.href = IMG.url; b.download = X ? archivo(X) : 'certificado.jpg'; } }

  /* ---------- la ventana: elegir uno o ver el tuyo */
  const DONDE = () => { const d = A.dondeQuedan(); return d ? ', todos en ' + esc(d) + ',' : ''; };
  const LETRA = '<p class="fam-letra">Gratis. Adoptar un pueblo no da puntos, no cambia el sorteo ni lo salva: si le toca, cae. Cuál has adoptado se guarda solo en este navegador.</p>';
  function cab(a, b) { $('ado-sub').textContent = a; $('ado-t').textContent = b; }
  function pintaElige(anima) {
    const M = A.mio(), tengo = M && M.i >= 0 && !M.cae ? M : null, n = A.enPie(); cab('Gratis · hasta la final', 'Adopta un pueblo');
    const i = V.i; let h = V.nota ? `<p class="ado-nota" role="status">${V.nota}</p>` : `<p class="adv-sub">${tengo ? `Ahora cuidas de <b>${parte(tengo.t.n)}</b>. Si te quedas con otro, lo cambias.` : `¿El tuyo ha caído o no tienes? Quédate con uno de los <b>${miles(n)}</b> que siguen en pie${DONDE()} y llévalo hasta la final.`}</p>`;
    h += `<div class="ado-mazo" id="ado-mazo">${carta(i)}</div><div class="ado-bot"><button type="button" class="boton blanco" id="ado-otro">Otro</button><button type="button" class="boton" id="ado-quiero">${CORAZON}<span>¡Me lo quedo!</span></button></div>`;
    h += `<form class="adv-busca" id="ado-form" autocomplete="off"><label for="ado-q">¿Uno en concreto? Prueba con tu apellido</label><div class="adv-fila"><input id="ado-q" type="text" inputmode="search" enterkeyhint="go" autocapitalize="words" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="Castro, Vilar…" role="combobox" aria-expanded="false" aria-controls="ado-ops" aria-autocomplete="list"><button type="submit" class="boton">Buscar</button></div><ul class="lista" id="ado-ops" role="listbox" aria-label="Pueblos en pie" hidden></ul><p class="aviso" id="ado-aviso" role="status"></p></form>`;
    if (tengo) h += '<button type="button" class="chip" id="ado-vuelve">Me quedo con el que tengo</button>';
    $('ado-in').innerHTML = h + LETRA; pintaFoto(); if (anima) $('ado-carta').classList.add('entra');
  }
  function otro(i, dir) {                            // la siguiente tarjeta (dir: hacia dónde se va la de ahora)
    const c = $('ado-carta'); if (!V || V.vista !== 'elige' || V.va) return;
    if (i == null) { if (!V.mazo.length) V.mazo = baraja().filter((k) => k !== V.i); i = V.mazo.shift(); if (i == null) return; } else V.mazo = V.mazo.filter((k) => k !== i);
    const yo = V, cambia = () => { if (V !== yo) return; V.va = false; V.i = i; V.nota = ''; const m = $('ado-mazo'); if (!m) return; m.innerHTML = carta(i); pintaFoto(); $('ado-carta').classList.add('entra'); const nt = document.querySelector('#ado-in .ado-nota'); if (nt) { const M = A.mio(); nt.outerHTML = `<p class="adv-sub">${M && M.i >= 0 && !M.cae ? `Ahora cuidas de <b>${parte(M.t.n)}</b>. Si te quedas con otro, lo cambias.` : `Quédate con uno de los <b>${miles(A.enPie())}</b> que siguen en pie${DONDE()} y llévalo hasta la final.`}</p>`; }
      const h = hab(i); di(nom(i) + ', ' + A.donde(P(i)) + (h == null ? '' : h === 1 ? ': un vecino' : h ? ': ' + miles(h) + ' vecinos' : ': no vive nadie') + '.'); };
    if (!c || A.calma) { cambia(); return; } V.va = true; c.classList.remove('lleva', 'entra'); c.style.transform = `translateX(${dir > 0 ? 120 : -120}%) rotate(${dir > 0 ? 14 : -14}deg)`; c.style.opacity = '0'; setTimeout(cambia, 190);
  }
  function quiero() {                                // ¡me lo quedo!
    if (!V || V.vista !== 'elige' || V.va) return; const i = V.i; if (A.est(i) !== 0) { otro(null, -1); return; }
    const guardado = A.adopta(i); V = { vista: 'mio', i, nuevo: true, nombre: V.nombre || '', frase: 0, com: false, sinMemoria: !guardado }; pintaMio(); $('ado-in').scrollTop = 0; const h = $('ado-h'); if (h) h.focus({ preventScroll: true }); amor(); di('¡Enhorabuena! ' + nom(i) + ' ya es tu pueblo adoptado.');
  }
  function amor() {                                  // corazones al adoptar
    const C = $('ado-mini') || $('ado-carta'); if (!C || A.calma) return; const b = document.createElement('div'); b.className = 'ado-amor'; b.setAttribute('aria-hidden', 'true');
    b.innerHTML = Array.from({ length: 16 }, (_, k) => { const a = (k / 16) * 6.283 + Math.random() * 0.3, r = 90 + Math.random() * 90; return `<i style="--x:${Math.round(Math.cos(a) * r * 1.25)}px;--y:${Math.round(Math.sin(a) * r - 40)}px;--g:${Math.round((Math.random() - 0.5) * 80)}deg;--d:${(Math.random() * 0.16).toFixed(2)}s"></i>`; }).join('');
    C.parentNode.style.position = 'relative'; C.parentNode.appendChild(b); setTimeout(() => b.remove(), 1600);
  }
  const FRASES = (t, X) => { const p = A.sitio(t), r = A.region(t), g = A.guardado(), fuera = r && (g == null || g < 0 || A.region(P(g)) !== r);
    return (X.fiesta ? [`He adoptado a ${p}. ¡Fiesta en mi pueblo! 🎉`, `${p} es mi pueblo adoptado 🏡 ¡Que no caiga!`] : [`He adoptado a ${p}. ¡Escudo para mi pueblo! 🛡️`, `${p} es mi pueblo adoptado 🏡 ¡Que no caiga!`]).concat(fuera ? [`No soy de ${r}, pero ${p} ya es mi pueblo 🏡`] : []); };
  const pancarta = (n) => { n = n.replace(/^(?:Los|Las|La|El|Mis?|Tus?)\s/, (x) => x.toLowerCase()); for (const f of n ? ['Adoptado por ' + n].concat(/^el\s/.test(n) ? [] : ['Es de ' + n]) : []) if (f.length <= 25) return f; return n ? 'Adoptado con cariño' : ''; };   // como mucho, 25 letras
  function cuida(X) {                                // lo que se puede hacer por él: gratis, el comentario para el escudo; de pago, lo de siempre (sus enlaces son los de la ficha)
    const t = X.t, i = X.i, J = A.J(), T = parte(t.n), PR = A.PRECIO, eur = A.eur, pago = J.demo ? null : J.pago, pap = A.papeletas(i), F = []; let h = '', mas = '';
    if (pap) { const L = FRASES(t, pap), f = L[V.frase % L.length];
      h += V.com ? `<div class="ado-com"><p><b>${pap.fiesta ? 'Papeletas para la fiesta' : 'Papeletas para el escudo'}</b>: cada like a un comentario que lo nombre es una. Copia este:</p><output id="ado-com-t">${esc(f)}</output><div class="fila"><button type="button" class="boton" id="ado-copia">Copiar</button><button type="button" class="chip" id="ado-frase">Otra frase</button></div><p>${pap.cuando}</p>${pap.redes}<p class="aviso" id="ado-com-av" role="status"></p></div>`
        : `<button type="button" class="ado-op libre" id="ado-com">${ESCUDO}<span>${pap.fiesta ? 'Pide una fiesta para él' : 'Pide un escudo para él'}<small>Comenta su nombre en el último episodio: cada like es una papeleta.</small></span><span class="precio">Gratis</span></button>`; }
    if (pago) { const g = A.guardado(), mio = g != null && g >= 0 && g !== i && A.est(g) === 2 ? g : -1, n = limpia(V.nombre);
      const K = A.pack(i);
      if (K) F.push(`<a class="ado-op" id="ado-pack" target="_blank" rel="noopener" href="${esc(K.href)}"><canvas data-mini="${K.que}" aria-hidden="true"></canvas><span>${K.h}<small>${K.p}</small></span><span class="precio">${eur(K.precio)}</span></a>`);
      else if (pago.tuneo) F.push(`<a class="ado-op" href="#tunea-${t.c}"><canvas data-mini="tuneo" aria-hidden="true"></canvas><span>Ponle algo<small>Un gorro, unas gafas, una vaca… Se ve en el mapa.</small></span><span class="precio">desde ${eur(PR.tuneo)}</span></a>`);
      if (K && pago.tuneo) mas = `<p class="ado-mas"><a href="#tunea-${t.c}">O elige tú lo que lleva</a>: un gorro, unas gafas, una vaca… desde ${eur(PR.tuneo)}.</p>`;
      if (pago.pancarta) F.push(`<a class="ado-op" id="ado-pan" target="_blank" rel="noopener" href="${esc(pago.pancarta.split('{ref}').join('PAN-' + t.c))}"><canvas data-mini="pancarta" aria-hidden="true"></canvas><span>Que todos vean que es tuyo<small>Una pancarta junto a su casita: «${esc(pancarta(n) || 'Adoptado por Marta')}».</small></span><span class="precio">${eur(PR.pancarta)}</span></a>`);
      if (pago.relevo) F.push(`<a class="ado-op" href="#relevo-${mio >= 0 ? P(mio).c + '-' + t.c : 'a-' + t.c}"><canvas data-mini="relevo" aria-hidden="true"></canvas><span>${mio >= 0 ? 'Que ' + parte(nom(mio)) + ' le pase el relevo' : '¿Tu pueblo cayó? Que le pase el relevo'}<small>Flores para el que cayó; oro y el banderín para ${T}.</small></span><span class="precio">${eur(PR.relevo)}</span></a>`); }
    if (!h && !F.length) return '';
    return `<section class="ado-caja" aria-labelledby="ado-cu"><h3 id="ado-cu">Cuídalo hasta la final</h3><div class="ado-filas">${h}${F.join('')}</div>${mas}${F.length ? '<p class="aviso" id="ado-cu-av" role="status"></p><p class="ado-letra">Lo de pago, con IVA incluido. Solo decora: no lo salva ni cambia el sorteo. La pancarta sale cuando revisamos la frase. Solo para mayores de 18 años.</p>' : ''}</section>`;
  }
  function antes(X) {                                // los que has adoptado antes y tu récord
    const L = A.lista().map(A.de).filter((x) => x && x.i >= 0); if (L.length < 2) return ''; const m = L.reduce((a, b) => (b.n > a.n ? b : a));
    return `<div class="ado-caja ado-antes"><h3>Tus pueblos adoptados</h3>${L.slice().reverse().slice(0, 8).map((x) => `<p><b>${parte(x.t.n)}</b> (${parte(A.donde(x.t))}): ${x.gana ? '¡ha ganado!' : x.cae ? 'cayó el día ' + x.cae + (x.n ? '; aguantó ' + cats(x.n) + ' contigo' : '') : 'sigue en pie'}</p>`).join('')}${m.n ? `<p>Tu récord: <b>${cats(m.n)}</b> con ${parte(m.t.n)}.</p>` : ''}</div>`;
  }
  function pintaMio() {
    const X = A.mio(), J = A.J(), in_ = $('ado-in'); if (!X || X.i < 0) return; const t = X.t, T = parte(t.n), d = X.d, n = A.enPie(), juega = A.juega ? A.juega() : A.hay(), nuevos = A.hay(); V.i = X.i;   // nuevos: se puede adoptar otro (cerrado desde el 19-12, encargo 26)
    const rec = V.nuevo && !X.cae && !X.gana;   // recién adoptado
    cab('Tu pueblo adoptado', rec ? '¡Ya tienes pueblo!' : X.gana ? '¡Ha ganado!' : X.cae ? 'Ha caído' : 'Sigue en pie');
    const tit = X.gana ? `¡${T} es el último pueblo en pie!` : X.cae ? `${T} ha caído` : rec ? `¡Enhorabuena! ${T} es tuyo` : `${T} sigue en pie`;
    const txt = X.gana ? 'De los ' + miles(A.total()) + ' pueblos que empezaron, ha ganado el que adoptaste tú.' : X.cae ? `Fue el día ${X.cae}${d && d.titulo ? ': «' + esc(d.titulo) + '»' : ''}. ${X.n ? `Contigo aguantó ${cats(X.n)}.` : 'Contigo no llegó a aguantar ninguna. No es culpa tuya: lo decide el sorteo.'}`
      : X.n ? `Ha aguantado ${cats(X.n)} contigo y quedan ${A.pueblos(n)}.` : rec ? 'Su primera catástrofe contigo, en el próximo episodio: vuelve a ver si aguanta.' : 'Desde que lo adoptaste no ha caído ninguna catástrofe. La siguiente, en el próximo episodio.';
    const eti = X.gana ? ['gana', 'Ganador'] : X.cae ? ['cae', 'Descanse en paz'] : ['pie', 'En pie'];
    let h = `<h3 class="ado-h" id="ado-h" tabindex="-1">${tit}</h3><p class="ado-p">${txt}</p>${V.sinMemoria ? '<p class="ado-nota">Este navegador no deja guardar nada: al cerrar la página se olvida de cuál es el tuyo.</p>' : ''}`;
    const tarjeta = `<div style="position:relative"><article class="ado-carta" id="ado-carta" aria-labelledby="ado-n"><div class="ado-foto"><canvas id="ado-cv" aria-hidden="true"></canvas><span class="ado-pegata ${eti[0]}">${eti[1]}</span></div><div class="ado-datos">${cartel(X.i, X.gana ? 'ganador' : X.cae ? 'eliminado' : 'enpie')}${cifras(X.i, X)}</div></article></div>`;
    const mapa = `<div class="ado-acc"><button type="button" class="chip" id="ado-ver">Verlo en el mapa</button>${!X.cae && !X.gana && nuevos ? '<button type="button" class="chip" id="ado-cambia">Cambiar de pueblo</button>' : ''}</div>`;
    const presume = `<section class="ado-caja" aria-labelledby="ado-pr"><h3 id="ado-pr"${rec ? ' class="oculto"' : ''}>${X.cae ? 'Cuéntalo' : 'Presume de pueblo'}</h3><div class="ado-pre${rec ? ' gran' : ''}"><button type="button" class="ado-mini" id="ado-mini" aria-label="Ver el certificado en grande"><img id="ado-img" alt="Certificado de adopción de ${esc(t.n)}" width="168" height="210"></button>`
      + `<label class="ado-de" for="ado-de"><span>¿A nombre de quién?</span><input id="ado-de" type="text" maxlength="22" autocomplete="off" autocapitalize="words" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="${rec ? 'Marta' : 'Marta, los primos…'}" value="${esc(V.nombre)}"><small>Sale en tu certificado. No se guarda.</small></label></div>`
      + `<button type="button" class="boton wa" id="ado-manda">${A.foto ? 'Mandar el certificado' : 'Contarlo por WhatsApp'}</button><a class="chip" id="ado-baja" href="#adopta" download>Guardar la imagen</a><p class="aviso" id="ado-pr-av" role="status"></p></section>`;
    if (rec) h += presume + mapa;                    // lo primero, su certificado; la tarjeta ya la acaba de ver
    else { h += tarjeta; if (X.cae && nuevos) h += `<div class="ado-acc"><button type="button" class="boton" id="ado-nuevo" style="width:100%;background:#3ddc84">${CORAZON}<span>Adopta otro: quedan ${miles(n)}</span></button></div>`; h += mapa;
      if (X.cae && juega && !J.demo && J.pago.flores) h += `<section class="ado-caja"><div class="ado-filas"><a class="ado-op" id="ado-flor" target="_blank" rel="noopener" href="${esc(J.pago.flores.split('{ref}').join('FLO-' + t.c))}"><canvas data-mini="flores" aria-hidden="true"></canvas><span>Déjale flores<small>Se ven junto a su tumba, en el mapa.</small></span><span class="precio">${A.eur(A.PRECIO.flores)}</span></a></div><p class="aviso" id="ado-cu-av" role="status"></p><p class="ado-letra">IVA incluido. No lo devuelven al juego. Solo para mayores de 18 años.</p></section>`;
      h += presume; }
    if (!X.cae && !X.gana && juega) h += cuida(X);
    in_.innerHTML = h + antes(X) + LETRA; pintaFoto(); minis(X.i); haceImg(true);
  }
  function minis(i) { for (const c of document.querySelectorAll('#ado-in canvas[data-mini]')) { const r = c.getBoundingClientRect(); A.mini(c, i, c.dataset.mini, Math.round(r.width) || 66, Math.round(r.height) || 50); } }
  function repintaCuida() { const c = document.querySelector('[aria-labelledby="ado-cu"]'), X = A.mio(); if (!c || !X) return; c.outerHTML = cuida(X); minis(X.i); }

  /* ---------- presumir: el certificado con el enlace (o solo el enlace, si el móvil no deja mandar fotos) */
  function texto(X) {
    const s = A.sitio(X.t), v = hab(X.i), n = A.enPie(), u = A.url(X.t.c);
    if (X.gana) return '🏆 El último pueblo en pie de España es el que adopté yo: ' + s + '.\n' + u;
    if (X.cae) return '💀 Ha caído mi pueblo adoptado: ' + s + ', el día ' + X.cae + '. ' + (X.n ? 'Aguantó ' + cats(X.n) + ' conmigo.' : 'No me dio tiempo ni a presumir de él.') + '\nQuedan ' + miles(n) + ' en pie. Adopta uno, es gratis: ' + u;
    return (X.n ? '🏡 Mi pueblo adoptado sigue en pie: ' + s + '. Ha aguantado ' + cats(X.n) + ' conmigo y quedan ' + A.pueblos(n) + '.' : '🏡 He adoptado un pueblo: ' + s + (v == null ? '' : v === 1 ? ', un vecino' : v ? ', ' + miles(v) + ' vecinos' : ', donde no vive nadie') + '. Ha aguantado ' + cats(A.dia()) + ' y quedan ' + miles(n) + ' en pie.')
      + '\n¿El tuyo ha caído o no tienes? Adopta uno, es gratis: ' + u;
  }
  async function manda() {
    const X = A.mio(), av = $('ado-pr-av'); if (!X || X.i < 0) return; const txt = texto(X), u = A.url(X.t.c);
    if (!navigator.share) { window.open('https://wa.me/?text=' + encodeURIComponent(txt), '_blank', 'noopener'); av.textContent = 'Se abre WhatsApp. Si no, este es el enlace: ' + u; return; }
    try { if (A.foto && IMG && IMG.f) await navigator.share({ files: [IMG.f], text: txt }); else await navigator.share({ text: txt }); av.textContent = ''; }
    catch (e) { if (e && e.name === 'AbortError') return; av.textContent = (await A.copia(txt)) ? 'Copiado: pégalo en WhatsApp o donde quieras.' : 'No se ha podido compartir. El enlace es ' + u; }
  }
  function grande() {                                // el certificado a pantalla completa (para guardarlo con el dedo)
    if (!IMG || document.querySelector('.ado-grande')) return; const X = A.mio(), b = document.createElement('div'); b.className = 'ado-grande'; b.setAttribute('role', 'dialog'); b.setAttribute('aria-modal', 'true'); b.setAttribute('aria-label', 'Certificado de adopción');
    b.innerHTML = `<img src="${IMG.url}" alt="Certificado de adopción de ${esc(X.t.n)}"><div class="fila"><a class="boton" href="${IMG.url}" download="${esc(archivo(X))}">Guardar</a><button type="button" class="boton blanco" data-cierra>Cerrar</button></div>`;
    b.addEventListener('click', (ev) => { if (ev.target === b || ev.target.closest('[data-cierra]')) chica(); }); $('ado').appendChild(b); b.querySelector('[data-cierra]').focus({ preventScroll: true });
  }
  const chica = () => { const b = document.querySelector('.ado-grande'); if (!b) return false; b.remove(); const m = $('ado-mini'); if (m) m.focus({ preventScroll: true }); return true; };

  /* ---------- el buscador: solo los que siguen en pie */
  let ops = [], act = -1;
  function lista(v) {
    const L = $('ado-ops'), I = $('ado-q'); if (!L) return; if (!A.norm(v)) { L.hidden = true; L.innerHTML = ''; I.setAttribute('aria-expanded', 'false'); I.removeAttribute('aria-activedescendant'); ops = []; act = -1; return; }
    const R = A.busca(v); ops = R.filter((i) => A.est(i) === 0).slice(0, 6); act = -1;
    L.innerHTML = ops.length ? ops.map((i, k) => `<li role="option" id="ado-op-${k}" data-i="${i}" aria-selected="false">${esc(nom(i))}<span>${esc(A.donde(P(i)))}</span></li>`).join('') : `<li class="nada" role="presentation">${R.length ? 'De los que se llaman así, no queda ninguno en pie.' : 'No encuentro ningún pueblo con ese nombre.'}</li>`;
    L.hidden = false; L.scrollTop = 0; I.setAttribute('aria-expanded', 'true'); I.removeAttribute('aria-activedescendant');
  }
  function marca(n) { const L = $('ado-ops'); if (!ops.length) return; act = (n + ops.length) % ops.length; [...L.querySelectorAll('[role=option]')].forEach((li, k) => { li.setAttribute('aria-selected', k === act ? 'true' : 'false'); if (k === act) li.scrollIntoView({ block: 'nearest' }); }); $('ado-q').setAttribute('aria-activedescendant', 'ado-op-' + act); }
  function envia() {
    const I = $('ado-q'), av = $('ado-aviso'); if (!A.norm(I.value)) { av.textContent = 'Escribe un nombre y elígelo en la lista.'; I.focus(); return; }
    if (!ops.length) lista(I.value); if (!ops.length) { av.textContent = 'De los que se llaman así, no queda ninguno en pie.'; return; } pon(ops[Math.max(0, act)]);
  }
  function pon(i) { const I = $('ado-q'); I.value = ''; lista(''); $('ado-aviso').textContent = ''; I.blur(); otro(i, 1); $('ado-in').scrollTo({ top: 0, behavior: A.calma ? 'auto' : 'smooth' }); }

  /* ---------- abrir, cerrar y los toques */
  async function abre(o) {                           // o.para: el que viene en el enlace de alguien (o.de 'enlace') o el de la ficha que se mira (o.de 'ficha') · o.nuevo: recién adoptado en la ficha · o.otro: a elegir, sin pasar por el que cayó
    const yo = V = { vista: 'carga', i: -1, o: o || {}, nombre: V ? V.nombre : '', frase: 0, com: false };
    cab(A.hay() ? 'Gratis · hasta la final' : 'Tu pueblo adoptado', A.hay() ? 'Adopta un pueblo' : 'Un segundo…'); $('ado-in').innerHTML = '<p class="adv-sub">Un segundo: estoy buscando los pueblos que siguen en pie…</p>';
    await Promise.race([vecinos(), new Promise((r) => setTimeout(r, 2500))]); if (V !== yo) return; muestra();
  }
  function muestra() {                               // lo que toca enseñar según lo que haya
    const yo = V; if (!yo) return; if (A.cargando()) return;                    // las aldeas, por llegar: repinta() vuelve a entrar aquí cuando lleguen
    const M = A.mio(), o = yo.o, j = o.para ? A.indice(o.para) : null, puede = A.hay(); yo.o = {};
    if (o.nuevo && M && M.i >= 0) { yo.vista = 'mio'; yo.nuevo = true; yo.sinMemoria = !!o.sinMemoria; pintaMio(); amor(); di('¡Enhorabuena! ' + M.t.n + ' ya es tu pueblo adoptado.'); return; }
    if (j != null && puede && !(M && M.i === j)) {
      const v = A.est(j) === 0, d = A.cayo(j), mz = baraja().filter((k) => k !== j); yo.vista = 'elige'; yo.mazo = mz; yo.i = v ? j : mz.shift();
      yo.nota = o.de === 'ficha' ? (M && M.i >= 0 && !M.cae ? `Ahora cuidas de <b>${parte(M.t.n)}</b>, que sigue en pie. ¿Lo cambias por <b>${parte(nom(j))}</b>?` : '')
        : v ? `<b>${parte(nom(j))}</b> es el pueblo adoptado de quien te manda el enlace, y sigue en pie. ${M && M.i >= 0 && !M.cae ? `Ahora cuidas de <b>${parte(M.t.n)}</b>: si adoptas otro, lo cambias.` : '¿Lo adoptas tú también o prefieres otro?'}` : `<b>${parte(nom(j))}</b>, el que te mandan, ${d ? 'cayó el día ' + d : 'ya ha caído'}. Pero quedan ${miles(A.enPie())} en pie: ¿te quedas con uno?`;
      if (yo.i == null) { vacio(); return; } pintaElige(true); return;
    }
    if (M && M.i >= 0 && !(o.otro && M.cae && puede)) { yo.vista = 'mio'; pintaMio(); return; }
    if (!puede) { vacio(); return; }
    yo.vista = 'elige'; yo.mazo = baraja(); yo.i = yo.mazo.shift(); if (yo.i == null) { vacio(); return; } pintaElige(true);
  }
  function vacio() { V.vista = 'vacio'; $('ado-in').innerHTML = '<p class="adv-sub">Ya no quedan pueblos para adoptar: el juego ha llegado al final.</p>' + LETRA; }
  function elige(nota) { const n = V ? V.nombre : ''; V = { vista: 'elige', mazo: baraja(), nombre: n, nota: nota || '', frase: 0 }; V.i = V.mazo.shift(); if (V.i == null) { vacio(); return; } pintaElige(true); $('ado-in').scrollTop = 0; $('ado-in').focus({ preventScroll: true }); }
  function repinta() {                               // han llegado las aldeas o ha cambiado el juego con la ventana abierta
    if (!V) return; if (V.vista === 'carga' || V.vista === 'vacio') { muestra(); return; } if (V.vista === 'mio') pintaMio(); else if (V.vista === 'elige' && A.est(V.i) !== 0) elige('');
  }
  function cierra() { chica(); clearTimeout(imgT); V = null; $('ado-in').innerHTML = ''; }

  const C = $('ado-in');
  C.addEventListener('click', async (ev) => {
    if (!V) return; if (!ev.target.closest('.adv-busca')) lista('');
    const li = ev.target.closest('#ado-ops li[data-i]'); if (li) { pon(+li.dataset.i); return; }
    const b = ev.target.closest('button, a'); if (!b) return;
    if (b.id === 'ado-otro') otro(null, -1);
    else if (b.id === 'ado-quiero') quiero();
    else if (b.id === 'ado-nuevo' || b.id === 'ado-cambia') elige('');
    else if (b.id === 'ado-vuelve') { V = { vista: 'mio', i: -1, nombre: V.nombre || '', frase: 0, com: false }; pintaMio(); C.scrollTop = 0; C.focus({ preventScroll: true }); }
    else if (b.id === 'ado-ver') { const X = A.mio(); if (X) A.ver(X.i); }
    else if (b.id === 'ado-manda') manda();
    else if (b.id === 'ado-mini') grande();
    else if (b.id === 'ado-baja') { if (!IMG) { ev.preventDefault(); haceImg(true); $('ado-pr-av').textContent = 'Un momento, que se está haciendo. Vuelve a tocar.'; } else $('ado-pr-av').textContent = DENTRO ? 'Estás dentro de otra app y puede que no se guarde: toca la imagen y mantén el dedo encima, o abre loquepasahoy.es en Chrome o Safari.' : 'Guardada. Si no la encuentras, toca la imagen y mantén el dedo encima.'; }
    else if (b.id === 'ado-com') { V.com = true; repintaCuida(); const o = $('ado-copia'); if (o) o.focus({ preventScroll: true }); }
    else if (b.id === 'ado-frase') { V.frase++; repintaCuida(); const o = $('ado-frase'); if (o) o.focus({ preventScroll: true }); }
    else if (b.id === 'ado-copia') {
      const o = $('ado-com-t'), av = $('ado-com-av'); if (await A.copia(o.textContent)) { b.textContent = 'Copiado'; av.textContent = 'Pégalo en los comentarios y pide likes.'; setTimeout(() => { if (b.isConnected) b.textContent = 'Copiar'; }, 2500); }
      else { const r = document.createRange(); r.selectNodeContents(o); const s = getSelection(); s.removeAllRanges(); s.addRange(r); av.textContent = 'No se ha podido copiar solo. El texto está seleccionado: cópialo tú.'; }
    } else if (b.id === 'ado-pan') { const f = pancarta(limpia(V.nombre)), av = $('ado-cu-av'); av.textContent = 'La página de pago se abre aparte: escribe allí tu frase' + (f ? ', por ejemplo «' + f + '»' : ', por ejemplo «Adoptado por Marta»') + ' (hasta 25 letras).'; }
    else if (b.id === 'ado-pack') $('ado-cu-av').textContent = 'La página de pago se abre aparte. Cuando termines, aparece en el mapa en unos minutos (como mucho, 24 horas).';
    else if (b.id === 'ado-flor') { const av = $('ado-cu-av'); if (av) av.textContent = 'La página de pago se abre aparte. Cuando termines, las flores aparecen en unos minutos.'; }
  });
  C.addEventListener('submit', (ev) => { ev.preventDefault(); if (ev.target.id === 'ado-form') envia(); });
  C.addEventListener('input', (ev) => { if (ev.target.id === 'ado-q') { $('ado-aviso').textContent = ''; lista(ev.target.value); } else if (ev.target.id === 'ado-de' && V) { V.nombre = ev.target.value; haceImg(false); const s = document.querySelector('#ado-pan small'); if (s) s.textContent = 'Una pancarta junto a su casita: «' + (pancarta(limpia(V.nombre)) || 'Adoptado por Marta') + '».'; } });
  C.addEventListener('keydown', (ev) => {
    if (ev.target.id === 'ado-q') { if (ev.key === 'ArrowDown') { ev.preventDefault(); if (!ops.length) lista(ev.target.value); marca(act + 1); } else if (ev.key === 'ArrowUp') { ev.preventDefault(); marca(act - 1); } }
    else if (ev.target.id === 'ado-de' && ev.key === 'Enter') { ev.preventDefault(); ev.target.blur(); }
  });
  // arrastrar la tarjeta: a la izquierda, otro; a la derecha, me lo quedo
  let D = null;
  C.addEventListener('pointerdown', (ev) => { const c = ev.target.closest('#ado-mazo .ado-carta'); if (!c || !V || V.va || (ev.pointerType === 'mouse' && ev.button)) return; D = { c, x: ev.clientX, y: ev.clientY, dx: 0, id: ev.pointerId, on: false }; });
  C.addEventListener('pointermove', (ev) => {
    if (!D || ev.pointerId !== D.id) return; const dx = ev.clientX - D.x, dy = ev.clientY - D.y;
    if (!D.on) { if (Math.abs(dx) < 9 || Math.abs(dx) < Math.abs(dy)) return; D.on = true; D.c.classList.remove('entra'); D.c.classList.add('lleva'); try { D.c.setPointerCapture(D.id); } catch (e) { /* nada */ } }
    D.dx = dx; D.c.style.transform = `translateX(${dx}px) rotate(${(dx / 22).toFixed(2)}deg)`; const u = Math.min(1, Math.abs(dx) / 100); D.c.querySelector('.si').style.opacity = dx > 0 ? u : 0; D.c.querySelector('.no').style.opacity = dx < 0 ? u : 0;
  });
  const suelta = (ev) => { const d = D; if (!d || ev.pointerId !== d.id) return; D = null; if (!d.on) return; d.c.classList.remove('lleva'); if (ev.type === 'pointerup' && d.dx < -88) { otro(null, -1); return; } if (ev.type === 'pointerup' && d.dx > 88) { quiero(); return; } d.c.style.transform = ''; for (const x of d.c.querySelectorAll('.ado-di')) x.style.opacity = 0; };
  C.addEventListener('pointerup', suelta); C.addEventListener('pointercancel', suelta);
  let anT = 0; addEventListener('resize', () => { if (!V) return; clearTimeout(anT); anT = setTimeout(() => { if (V) { pintaFoto(); if (V.vista === 'mio' && V.i >= 0) minis(V.i); } }, 150); });
  if (document.fonts && document.fonts.load) document.fonts.load('900 40px Montserrat').catch(() => {});

  return { abre, cierra, repinta, chica, _: { V: () => V, certificado, escena, hab, vecinos, texto, img: () => IMG } };
}
window.LQP_ADOPTA = ventana;
})();

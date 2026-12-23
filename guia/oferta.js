/* La oferta de la guía (desde el 30-11-2026; el usuario: «19 €, quedan 3, después a 40 €»): 19 € para las 3 primeras compras y, después,
   40 €. Es DE VERDAD: el enlace de Stripe de 19 € se cierra solo al completarse 3 compras, y las que quedan salen de data/cobros.json
   («guia»: las cuenta el robot de cobros cada 5 minutos por la metadata «precio» del enlace). Nada de precios tachados.
   Lo usan la página de la guía (guia/) y la portada de la web: precios y enlaces, solo aquí.

   En la página:
     [data-precio]        el precio de ahora («19 €»)
     [data-comprar]       botón de compra: texto «Comprar la guía por 19 €» y enlace de Stripe
     [data-que]           «Quedan 3 a este precio» / «Precio de la guía»
     [data-luego]         «Después, 40 €» / «Impuestos incluidos»
     [data-quedan]        cuántas quedan a 19 € («3»)
     [data-solo-oferta]   solo se ve mientras quedan a 19 €
     [data-sin-oferta]    solo se ve cuando ya no quedan
   La barra de abajo (.barra-oferta) sale sola; en la página de la guía, solo cuando el botón grande no se ve.
   En la portada no sale mientras se ve algo de lo que se vende del juego (23-12).
   11-12-2026: vendidas las 3, el usuario abre 5 más a 19 € con el PDF nuevo («ponerla a 19 de nuevo y poner que quedan 5… y luego a 40»):
   el MISMO enlace de 19 €, con el límite de Stripe subido de 3 a 8 compras. */
(() => {
'use strict';
const OFERTA = {
  plazas: 8,                                                                        // 3 desde el 30-11-2026 (vendidas) + 5 desde el 11-12-2026 (límite del enlace: 8)
  oferta: { precio: 19, enlace: 'https://buy.stripe.com/8x2eV57mBelD2n97JDdnW0h' },   // plink_1UhXud1p5e7gGFT3KdJc96xp (metadata precio «oferta19»; se cierra solo a las 8)
  normal: { precio: 40, enlace: 'https://buy.stripe.com/8x26ozcGVcdv2n9e81dnW0i' },   // plink_1UhXuj1p5e7gGFT38eRud9cU (metadata precio «normal40»)
};
const NB = ' ';
const quieto = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
const $$ = s => document.querySelectorAll(s);
const euros = n => n + NB + '€';
let vendidas = 3;   // las vendidas al abrir las 5 nuevas (11-12-2026); el número bueno llega de data/cobros.json
const quedan = () => Math.max(0, OFERTA.plazas - vendidas);
const quedanTxt = q => (q === 1 ? 'Queda 1' : 'Quedan ' + q) + ' a este precio';

function textos() {
  const q = quedan(), lanz = q > 0, p = lanz ? OFERTA.oferta : OFERTA.normal;
  $$('[data-precio]').forEach(e => { e.textContent = euros(p.precio); });
  $$('[data-comprar]').forEach(e => { e.textContent = 'Comprar la guía por ' + euros(p.precio); e.href = p.enlace; });
  $$('[data-comprar-enlace]').forEach(e => { e.href = p.enlace; });
  $$('[data-que]').forEach(e => { e.textContent = lanz ? quedanTxt(q) : 'Precio de la guía'; });
  $$('[data-luego]').forEach(e => { e.textContent = lanz ? 'Después, ' + euros(OFERTA.normal.precio) : 'Impuestos incluidos'; });
  $$('[data-quedan]').forEach(e => { e.textContent = q; });
  $$('[data-quedan-linea]').forEach(e => { e.textContent = (q === 1 ? 'Queda 1' : 'Quedan ' + q) + ' · después, ' + euros(OFERTA.normal.precio); });   // corto: la barra no cabe en el móvil
  $$('[data-solo-oferta]').forEach(e => { e.hidden = !lanz; });
  $$('[data-sin-oferta]').forEach(e => { e.hidden = lanz; });
  document.documentElement.classList.toggle('con-oferta', lanz);
}
textos();
// las vendidas a 19 €: data/cobros.json, «guia» (lo apunta el robot de cobros; si no se puede leer, se queda en lo de arriba)
try {
  const src = (document.currentScript && document.currentScript.src) || location.href;
  fetch(new URL('../data/cobros.json', src), { cache: 'no-cache' }).then(r => (r.ok ? r.json() : null)).then(j => {
    const v = j && j.guia ? Number(j.guia.oferta19 || 0) : 0;
    if (Number.isFinite(v) && v !== vendidas) { vendidas = v; textos(); }
  }).catch(() => {});
} catch (e) { /* sin fetch: se queda como está */ }

/* ---- barra de abajo ---- */
const css = document.createElement('style');
css.textContent = `
.barra-oferta{position:fixed;left:10px;right:10px;bottom:10px;z-index:60;display:flex;align-items:center;gap:12px;max-width:560px;margin:0 auto;
  background:#0b1736;color:#fff;border:3px solid #0b1736;border-radius:16px;padding:9px 9px 9px 15px;box-shadow:0 6px 0 rgba(3,10,30,.35),0 12px 30px rgba(3,10,30,.35);
  font-family:'Montserrat','Avenir Next','Segoe UI',system-ui,sans-serif;transform:translateY(0);transition:transform .25s ease,opacity .25s ease}
.barra-oferta.fuera{transform:translateY(140%);opacity:0;pointer-events:none}
.barra-oferta[hidden]{display:none!important}
.barra-oferta .bo-t{flex:1;min-width:0;line-height:1.15}
.barra-oferta .bo-t > b{display:block;font-weight:900;font-size:16px;white-space:nowrap}
.barra-oferta .bo-t > span{display:block;margin-top:2px;font-weight:700;font-size:13.5px;color:#ffd43b;font-variant-numeric:tabular-nums;white-space:nowrap}
.barra-oferta i{font-style:normal}
.barra-oferta a{flex:none;display:inline-flex;align-items:center;justify-content:center;min-height:46px;padding:0 16px;border:3px solid #fff;border-radius:12px;
  background:#ffd43b;color:#0b1736;font-weight:800;font-size:15px;text-decoration:none;white-space:nowrap}
.con-oferta body{padding-bottom:84px}
@media (prefers-reduced-motion:reduce){.barra-oferta{transition:none}}`;
document.head.appendChild(css);

const enGuia = !!document.querySelector('[data-pagina-guia]');
const barra = document.createElement('div');
barra.className = 'barra-oferta';
barra.setAttribute('data-solo-oferta', '');
barra.setAttribute('role', 'region');
barra.setAttribute('aria-label', 'Oferta de la guía');
barra.innerHTML = '<div class="bo-t"><b>La guía a <i data-precio></i></b><span data-quedan-linea></span></div>' +
  (enGuia ? '<a data-comprar-enlace href="#">Comprar</a>' : '<a href="guia/">Ver la guía</a>');
document.body.appendChild(barra);
textos();

/* que no tape lo importante: en la página de la guía sale cuando ya has pasado el botón grande (y se esconde mientras
   se ve el de abajo); en la portada, siempre, salvo mientras se ve la sección de la guía */
const tapar = [...document.querySelectorAll(enGuia ? '.precio [data-comprar]' : '#guia')];
if ('IntersectionObserver' in window && tapar.length) {
  const vistos = new Set();
  const actualiza = () => {
    const pasado = !enGuia || tapar[0].getBoundingClientRect().bottom < 0;
    barra.classList.toggle('fuera', vistos.size > 0 || !pasado);
  };
  const io = new IntersectionObserver(es => {
    es.forEach(e => { if (e.isIntersecting) vistos.add(e.target); else vistos.delete(e.target); });
    actualiza();
  }, { threshold: 0.2 });
  tapar.forEach(t => io.observe(t));
  /* 23-12: en la portada la barra tampoco tapa lo que se vende: se esconde mientras se ve, aunque sea un trozo, la primera pantalla
     (el muro, el relevo y «¡Ayuda a tu pueblo!»), la ficha de un pueblo, «Apoya», el muro o la tienda */
  if (!enGuia) {
    const io2 = new IntersectionObserver(es => {
      es.forEach(e => { if (e.isIntersecting) vistos.add(e.target); else vistos.delete(e.target); });
      actualiza();
    }, { threshold: 0 });
    document.querySelectorAll('.h-titulo,#ficha,#apoya,#muro,#tienda').forEach(t => io2.observe(t));
    if (scrollY < 200 && document.querySelector('.h-titulo')) barra.classList.add('fuera');   // al entrar, sin parpadeo
  }
  if (enGuia) addEventListener('scroll', actualiza, { passive: true });
  actualiza();
}
/* ---- casilla obligatoria: en la página de la guía, ningún botón de compra (tampoco el de la barra) lleva a Stripe
   si no se ha marcado «He leído… y acepto las condiciones…»; si no está marcada, te lleva a la casilla y la sacude ---- */
document.documentElement.classList.add('js');
if (enGuia) {
  const cajas = [...document.querySelectorAll('[data-acepto]')];
  const pon = v => {
    cajas.forEach(c => { c.checked = v; const l = c.closest('.acepto'); if (l && v) l.classList.remove('avisa'); });
    document.documentElement.classList.toggle('aceptado', v);
  };
  cajas.forEach(c => c.addEventListener('change', () => pon(c.checked)));
  pon(cajas.some(c => c.checked));
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-comprar],[data-comprar-enlace]');
    if (!a || !cajas.length || document.documentElement.classList.contains('aceptado')) return;
    e.preventDefault();
    const c = (a.closest('.precio') && a.closest('.precio').querySelector('[data-acepto]')) || cajas[0];
    const l = c.closest('.acepto');
    l.scrollIntoView({ behavior: quieto ? 'auto' : 'smooth', block: 'center' });
    l.classList.remove('avisa'); void l.offsetWidth; l.classList.add('avisa');
    setTimeout(() => c.focus({ preventScroll: true }), 400);
  }, true);
  const abre = () => {
    const d = document.querySelector('[data-condiciones]'); if (!d) return;
    d.open = true;
    requestAnimationFrame(() => { const sec = document.getElementById('condiciones'); if (sec) sec.scrollIntoView({ behavior: quieto ? 'auto' : 'smooth', block: 'start' }); });
  };
  document.querySelectorAll('a[href="#condiciones"]').forEach(a => a.addEventListener('click', abre));
  if (location.hash === '#condiciones') abre();
  addEventListener('hashchange', () => { if (location.hash === '#condiciones') abre(); });
}
})();

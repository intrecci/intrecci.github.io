/* Intrecci – pagina Negozio: prodotti dal catalogo, filtri e carrello a scomparsa */
import { carrello, caricaProdotti, listaProdotti, euro, escapeHtml, initHeader } from './negozio-core.js';

initHeader();

/* ---------- Prodotti ---------- */
const grid = document.getElementById('shop-grid');
const filters = document.querySelector('.filters');
let filtro = '';

function card(p) {
  const nelCarrello = carrello.read()[p.id] || 0;
  const esaurito = p.scorta <= 0;
  const pieno = !esaurito && nelCarrello >= carrello.max(p.id);
  const badge = esaurito ? '<span class="stock-badge is-out">Esaurito</span>'
    : p.scorta === 1 ? '<span class="stock-badge">Ultimo pezzo</span>'
    : p.scorta <= 3 ? '<span class="stock-badge">Ne restano ' + p.scorta + '</span>' : '';
  return '<li class="product shop-item' + (esaurito ? ' is-out' : '') + '" data-cat="' + escapeHtml(p.categoria) + '">' +
    '<div class="product-media"><img src="' + escapeHtml(p.foto) + '" alt="' + escapeHtml(p.nome + (p.numero ? ' ' + p.numero : '') + ' – ' + (p.descrizione || p.categoria)) + '" loading="lazy" decoding="async">' + badge + '</div>' +
    '<h2 class="product-title"><span>' + escapeHtml(p.nome) + (p.numero ? '<span class="num">' + escapeHtml(p.numero) + '</span>' : '') + '</span>' +
    '<span class="price">' + euro(p.prezzo) + '</span></h2>' +
    (p.descrizione ? '<p class="product-desc">' + escapeHtml(p.descrizione) + '</p>' : '') +
    '<button class="btn-outline" type="button" data-add="' + escapeHtml(p.id) + '"' + (esaurito || pieno ? ' disabled' : '') + '>' +
      (esaurito ? 'Esaurito' : pieno ? 'Tutti i pezzi sono nel carrello' : 'Aggiungi al carrello') + '</button>' +
    '</li>';
}

function render() {
  const attivi = listaProdotti().filter(p => p.attivo);
  // filtri dalle categorie presenti
  const categorie = [...new Set(attivi.map(p => p.categoria).filter(Boolean))];
  filters.innerHTML = ['', ...categorie].map(c =>
    '<button class="chip" type="button" data-filter="' + escapeHtml(c) + '" aria-pressed="' + (c === filtro) + '">' + (c ? escapeHtml(c) : 'Tutti') + '</button>').join('');
  filters.hidden = categorie.length < 2;
  const visibili = attivi.filter(p => !filtro || p.categoria === filtro);
  grid.innerHTML = visibili.length ? visibili.map(card).join('') : '<li class="cart-empty">Nessuna borsa disponibile in questo momento.</li>';
}

filters.addEventListener('click', e => {
  const b = e.target.closest('[data-filter]');
  if (!b) return;
  filtro = b.dataset.filter;
  render();
});

grid.addEventListener('click', e => {
  const btn = e.target.closest('[data-add]');
  if (!btn || btn.disabled) return;
  carrello.add(btn.dataset.add);
  openCart();
});

/* ---------- Carrello a scomparsa ---------- */
const drawer = document.getElementById('carrello');
const backdrop = document.querySelector('.drawer-backdrop');
const lines = document.getElementById('cart-lines');
const totalEl = document.getElementById('cart-total');
const checkout = document.getElementById('cart-checkout');
let lastFocus = null;

function renderCart() {
  const righe = carrello.righe();
  lines.innerHTML = righe.length ? righe.map(r => {
    const max = carrello.max(r.prodotto.id);
    return '<li class="cart-line">' +
      '<img src="' + escapeHtml(r.prodotto.foto) + '" alt="">' +
      '<div><div class="cart-line-name">' + escapeHtml(r.prodotto.nome) + (r.prodotto.numero ? '<span class="num">' + escapeHtml(r.prodotto.numero) + '</span>' : '') + '</div>' +
      '<div class="cart-line-price">' + euro(r.prodotto.prezzo) + (max <= 3 ? ' · disponibili ' + max : '') + '</div>' +
      '<div class="qty" aria-label="Quantità"><button type="button" data-qty="-1" data-id="' + escapeHtml(r.prodotto.id) + '" aria-label="Togli uno">−</button><span>' + r.qta + '</span>' +
      '<button type="button" data-qty="1" data-id="' + escapeHtml(r.prodotto.id) + '" aria-label="Aggiungi uno"' + (r.qta >= max ? ' disabled' : '') + '>+</button></div></div>' +
      '<button class="cart-remove" type="button" data-remove="' + escapeHtml(r.prodotto.id) + '">Rimuovi</button>' +
    '</li>';
  }).join('') : '<li class="cart-empty">Il carrello è vuoto.</li>';
  totalEl.textContent = euro(carrello.totale());
  checkout.toggleAttribute('aria-disabled', !righe.length);
  checkout.style.pointerEvents = righe.length ? '' : 'none';
  checkout.style.opacity = righe.length ? '' : '.4';
}
window.addEventListener('carrello', () => { renderCart(); render(); });

lines.addEventListener('click', e => {
  const q = e.target.closest('[data-qty]'), rm = e.target.closest('[data-remove]');
  if (q) carrello.setQty(q.dataset.id, (carrello.read()[q.dataset.id] || 0) + Number(q.dataset.qty));
  if (rm) carrello.setQty(rm.dataset.remove, 0);
});

function openCart() {
  lastFocus = document.activeElement;
  drawer.removeAttribute('inert'); drawer.setAttribute('aria-hidden', 'false');
  drawer.classList.add('is-open'); backdrop.classList.add('is-open');
  document.body.classList.add('no-scroll');
  setTimeout(() => drawer.querySelector('.drawer-close').focus(), 50);
}
function closeCart() {
  drawer.classList.remove('is-open'); backdrop.classList.remove('is-open');
  drawer.setAttribute('aria-hidden', 'true'); drawer.setAttribute('inert', '');
  document.body.classList.remove('no-scroll');
  if (lastFocus) lastFocus.focus();
}
document.querySelectorAll('[data-cart-open]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); openCart(); }));
document.querySelectorAll('[data-cart-close]').forEach(b => b.addEventListener('click', closeCart));
document.addEventListener('keydown', e => { if (e.key === 'Escape' && drawer.classList.contains('is-open')) closeCart(); });

/* ---------- Avvio ---------- */
grid.innerHTML = '<li class="cart-empty">Caricamento…</li>';
caricaProdotti()
  .then(() => { render(); renderCart(); if (location.hash === '#carrello') openCart(); })
  .catch(err => { console.warn(err); grid.innerHTML = '<li class="cart-empty">Non riusciamo a caricare il catalogo. Riprova tra poco.</li>'; });

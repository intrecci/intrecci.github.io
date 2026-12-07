/* Intrecci – Area admin: ordini, prodotti, magazzino */
import {
  backend, caricaProdotti, listaProdotti, initHeader, isAdmin, isDemo,
  messaggioErrore, euro, escapeHtml, fotoDaFile, config
} from './negozio-core.js';
import { catalogoIniziale } from './catalogo.js';

initHeader();

const app = document.getElementById('admin-app');
const STATI = [
  ['ricevuto', 'Ricevuto'], ['in_lavorazione', 'In lavorazione'], ['pagato', 'Pagato'],
  ['spedito', 'Spedito'], ['annullato', 'Annullato']
];
const nomeStato = s => (STATI.find(x => x[0] === s) || [s, s])[1];

let tab = (location.hash || '#ordini').slice(1);
if (!['ordini', 'prodotti', 'magazzino'].includes(tab)) tab = 'ordini';
let ordini = [];
let filtroStato = '';
let modifica = null; // prodotto in modifica (o {} per uno nuovo)

/* ---------- Accesso ---------- */

function card(inner) { return '<div class="card">' + inner + '</div>'; }

backend.onUser(async u => {
  if (!u) {
    app.innerHTML = card('<p class="eyebrow">Area riservata</p><h2>Accedi come admin</h2><p>Entra con l’account del negozio (' + escapeHtml(config.adminEmail) + ').</p>' +
      '<div class="actions"><a class="btn" href="account.html?next=admin">Accedi</a></div>');
    return;
  }
  if (!u.verificato) {
    app.innerHTML = card('<h2>Conferma la tua email</h2><p>Per entrare nell’area admin conferma prima l’email dell’account.</p><div class="actions"><a class="btn" href="account.html?next=admin">Vai al tuo account</a></div>');
    return;
  }
  if (!isAdmin(u)) {
    app.innerHTML = card('<p class="eyebrow">Area riservata</p><h2>Accesso non consentito</h2><p>Questa sezione è riservata al negozio. Sei collegato come ' + escapeHtml(u.email) + '.</p>' +
      '<div class="actions"><a class="btn" href="negozio.html">Vai al negozio</a></div>');
    return;
  }
  app.innerHTML = '<p class="section-lead" style="text-align:center">Caricamento dati…</p>';
  await ricarica();
});

async function ricarica() {
  try {
    const [o] = await Promise.all([backend.allOrders(), caricaProdotti()]);
    ordini = o;
    disegna();
  } catch (err) {
    app.innerHTML = card('<h2>Impossibile caricare i dati</h2><p>' + escapeHtml(messaggioErrore(err)) + '</p>');
  }
}

/* ---------- Struttura ---------- */

function disegna() {
  const daEvadere = ordini.filter(o => ['ricevuto', 'in_lavorazione', 'pagato'].includes(o.stato)).length;
  const esauriti = listaProdotti().filter(p => p.attivo && p.scorta <= 0).length;
  app.innerHTML =
    (isDemo ? '<p class="form-msg">Modalità prova: le modifiche restano solo in questo browser.</p>' : '') +
    '<div class="adm-tabs" role="tablist">' +
      tabBtn('ordini', 'Ordini', daEvadere) + tabBtn('prodotti', 'Prodotti', 0) + tabBtn('magazzino', 'Magazzino', esauriti) +
    '</div><div id="adm-panel"></div>';
  app.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => {
    tab = b.dataset.tab; modifica = null; history.replaceState(null, '', '#' + tab); disegna();
  }));
  ({ ordini: pannelloOrdini, prodotti: pannelloProdotti, magazzino: pannelloMagazzino })[tab]();
}

function tabBtn(id, label, n) {
  return '<button class="tab" role="tab" type="button" data-tab="' + id + '" aria-selected="' + (tab === id) + '">' + label +
    (n ? ' <span class="adm-count">' + n + '</span>' : '') + '</button>';
}

const panel = () => document.getElementById('adm-panel');
function avviso(testo, ok) {
  const p = document.createElement('p');
  p.className = 'adm-toast' + (ok ? '' : ' is-error');
  p.textContent = testo;
  document.body.appendChild(p);
  setTimeout(() => p.classList.add('is-leaving'), 2200);
  setTimeout(() => p.remove(), 2700);
}

/* ---------- Ordini ---------- */

function pannelloOrdini() {
  const lista = ordini.filter(o => !filtroStato || o.stato === filtroStato);
  panel().innerHTML =
    '<div class="adm-bar"><div class="filters" style="margin:0;justify-content:flex-start">' +
      [['', 'Tutti']].concat(STATI).map(([v, l]) => '<button class="chip" type="button" data-stato-filtro="' + v + '" aria-pressed="' + (filtroStato === v) + '">' + l +
        ' <span class="adm-muted">' + (v ? ordini.filter(o => o.stato === v).length : ordini.length) + '</span></button>').join('') +
    '</div><button class="linkbtn" type="button" data-ricarica>Aggiorna</button></div>' +
    (lista.length ? '<ul class="adm-orders">' + lista.map(rigaOrdine).join('') + '</ul>' : '<p class="adm-empty">Nessun ordine' + (filtroStato ? ' in questo stato' : ' per ora') + '.</p>');

  panel().querySelectorAll('[data-stato-filtro]').forEach(b => b.addEventListener('click', () => { filtroStato = b.dataset.statoFiltro; pannelloOrdini(); }));
  panel().querySelector('[data-ricarica]').addEventListener('click', ricarica);
  panel().querySelectorAll('[data-stato]').forEach(sel => sel.addEventListener('change', async () => {
    try { await backend.setOrderStatus(sel.dataset.stato, sel.value); ordini.find(o => o.id === sel.dataset.stato).stato = sel.value; avviso('Stato aggiornato', true); }
    catch (err) { avviso(messaggioErrore(err)); }
  }));
  panel().querySelectorAll('[data-copia]').forEach(b => b.addEventListener('click', async () => {
    const o = ordini.find(x => x.id === b.dataset.copia), c = o.cliente;
    const testo = c.nome + '\n' + c.indirizzo + ' ' + c.civico + '\n' + c.cap + ' ' + c.citta + ' (' + c.provincia + ')\nTel. ' + c.telefono;
    try { await navigator.clipboard.writeText(testo); avviso('Indirizzo copiato', true); } catch (e) { avviso('Copia non riuscita'); }
  }));
  panel().querySelectorAll('[data-elimina-ordine]').forEach(b => b.addEventListener('click', async () => {
    const o = ordini.find(x => x.id === b.dataset.eliminaOrdine);
    if (!confirm('Eliminare definitivamente l’ordine ' + o.numero + '? Le quantità in magazzino non vengono ripristinate.')) return;
    try { await backend.deleteOrder(o.id); ordini = ordini.filter(x => x.id !== o.id); avviso('Ordine eliminato', true); disegna(); }
    catch (err) { avviso(messaggioErrore(err)); }
  }));
}

function rigaOrdine(o) {
  const c = o.cliente || {};
  return '<li class="adm-order">' +
    '<div class="adm-order-head"><div><strong>' + escapeHtml(o.numero) + '</strong>' +
      '<span class="adm-muted">' + (o.creato ? o.creato.toLocaleString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '') + '</span></div>' +
      '<select class="adm-select" data-stato="' + escapeHtml(o.id) + '" aria-label="Stato dell’ordine ' + escapeHtml(o.numero) + '">' +
        STATI.map(([v, l]) => '<option value="' + v + '"' + (o.stato === v ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></div>' +
    '<div class="adm-order-body">' +
      '<div><p class="adm-label">Spedire a</p><address>' + escapeHtml(c.nome) + '<br>' + escapeHtml(c.indirizzo) + ' ' + escapeHtml(c.civico) + '<br>' +
        escapeHtml(c.cap) + ' ' + escapeHtml(c.citta) + ' (' + escapeHtml(c.provincia) + ')</address>' +
        '<p class="adm-contact"><a href="tel:' + escapeHtml((c.telefono || '').replace(/\s/g, '')) + '">' + escapeHtml(c.telefono) + '</a><br><a href="mailto:' + escapeHtml(c.email) + '">' + escapeHtml(c.email) + '</a></p>' +
        '<button class="linkbtn" type="button" data-copia="' + escapeHtml(o.id) + '">Copia indirizzo</button></div>' +
      '<div><p class="adm-label">Ordine</p><ul class="adm-items">' + (o.articoli || []).map(a => '<li><span>' + a.qta + ' × ' + escapeHtml(a.nome) + '</span><span>' + euro(a.prezzo * a.qta) + '</span></li>').join('') + '</ul>' +
        '<p class="adm-total"><span>Totale prodotti</span><strong>' + euro(o.totale) + '</strong></p>' +
        '<p class="adm-muted">Pagamento: ' + (o.pagamento === 'paypal' ? 'PayPal' : 'Bonifico') + ' · Spedizione da concordare</p>' +
        (o.note ? '<p class="adm-note"><span class="adm-label">Note</span>' + escapeHtml(o.note) + '</p>' : '') + '</div>' +
    '</div>' +
    '<div class="adm-order-foot"><span class="badge">' + nomeStato(o.stato) + '</span><button class="linkbtn adm-danger" type="button" data-elimina-ordine="' + escapeHtml(o.id) + '">Elimina</button></div>' +
  '</li>';
}

/* ---------- Prodotti ---------- */

function pannelloProdotti() {
  const lista = listaProdotti();
  if (modifica) return formProdotto();
  panel().innerHTML =
    '<div class="adm-bar"><p class="adm-muted" style="margin:0">' + lista.length + ' prodotti · quelli nascosti non compaiono nel negozio</p>' +
    '<button class="btn btn-sm" type="button" data-nuovo>+ Nuova borsa</button></div>' +
    (lista.length ? '<ul class="adm-products">' + lista.map(p =>
      '<li class="adm-product' + (p.attivo ? '' : ' is-hidden') + '">' +
        '<img src="' + escapeHtml(p.foto) + '" alt="">' +
        '<div><strong>' + escapeHtml(p.nome) + (p.numero ? ' <span class="num">' + escapeHtml(p.numero) + '</span>' : '') + '</strong>' +
        '<span class="adm-muted">' + escapeHtml(p.categoria || '—') + ' · ' + euro(p.prezzo) + ' · ' + (p.scorta > 0 ? p.scorta + ' in magazzino' : 'esaurito') + (p.attivo ? '' : ' · nascosto') + '</span></div>' +
        '<div class="adm-row-actions"><button class="linkbtn" type="button" data-modifica="' + escapeHtml(p.id) + '">Modifica</button>' +
        '<button class="linkbtn adm-danger" type="button" data-elimina="' + escapeHtml(p.id) + '">Elimina</button></div>' +
      '</li>').join('') + '</ul>'
    : '<div class="adm-empty"><p>Il catalogo è vuoto.</p><p class="adm-muted">Puoi importare le 11 borse del sito (con prezzi di prova e 1 pezzo ciascuna) e poi modificarle.</p>' +
      '<button class="btn" type="button" data-importa>Importa le borse attuali</button></div>');

  const q = s => panel().querySelector(s);
  if (q('[data-nuovo]')) q('[data-nuovo]').addEventListener('click', () => { modifica = {}; formProdotto(); });
  if (q('[data-importa]')) q('[data-importa]').addEventListener('click', async e => {
    e.target.disabled = true;
    try { await backend.importCatalog(catalogoIniziale); await caricaProdotti(); avviso('Catalogo importato', true); disegna(); }
    catch (err) { e.target.disabled = false; avviso(messaggioErrore(err)); }
  });
  panel().querySelectorAll('[data-modifica]').forEach(b => b.addEventListener('click', () => {
    modifica = { ...listaProdotti().find(p => p.id === b.dataset.modifica) }; formProdotto();
  }));
  panel().querySelectorAll('[data-elimina]').forEach(b => b.addEventListener('click', async () => {
    const p = listaProdotti().find(x => x.id === b.dataset.elimina);
    if (!confirm('Eliminare definitivamente "' + p.nome + (p.numero ? ' ' + p.numero : '') + '"? Se vuoi solo toglierla dal negozio, usa Modifica → Nascosto.')) return;
    try { await backend.deleteProduct(p.id); await caricaProdotti(); avviso('Prodotto eliminato', true); disegna(); }
    catch (err) { avviso(messaggioErrore(err)); }
  }));
}

function formProdotto() {
  const p = modifica, nuovo = !p.id;
  const categorie = [...new Set(listaProdotti().map(x => x.categoria).filter(Boolean))];
  panel().innerHTML = '<form class="adm-form" id="f-prodotto" novalidate>' +
    '<div class="co-head"><span class="num">' + (nuovo ? 'Nuova' : 'Modifica') + '</span><h2>' + (nuovo ? 'Nuova borsa' : escapeHtml(p.nome)) + '</h2></div>' +
    '<p class="form-msg is-error" id="p-errore" role="alert"></p>' +
    '<div class="adm-form-grid">' +
      '<div class="adm-photo"><div class="adm-photo-box" id="p-anteprima">' + (p.foto ? '<img src="' + escapeHtml(p.foto) + '" alt="">' : '<span>Nessuna foto</span>') + '</div>' +
        '<label class="btn-outline adm-upload">' + (p.foto ? 'Cambia foto' : 'Carica foto') + '<input type="file" accept="image/*" id="p-foto" hidden></label>' +
        '<p class="adm-muted">JPG o PNG. La foto viene ridimensionata automaticamente.</p></div>' +
      '<div class="form-grid">' +
        campo('nome', 'Nome', 's4', p.nome, 'es. Zebra Pop') +
        campo('numero', 'Numero <small>facoltativo</small>', 's2', p.numero, 'es. //04') +
        '<div class="field s3"><label for="p-categoria">Categoria</label><input id="p-categoria" name="categoria" list="p-categorie" value="' + escapeHtml(p.categoria || '') + '" placeholder="es. Pop bag"><datalist id="p-categorie">' +
          categorie.map(c => '<option value="' + escapeHtml(c) + '">').join('') + '</datalist><p class="field-error"></p></div>' +
        campo('prezzo', 'Prezzo (€)', 's3 half', p.prezzo, 'es. 45', 'number', 'step="0.5" min="0"') +
        '<div class="field"><label for="p-descrizione">Descrizione</label><textarea id="p-descrizione" name="descrizione" maxlength="400" placeholder="Tessuto, colori, misure…">' + escapeHtml(p.descrizione || '') + '</textarea></div>' +
        campo('scorta', 'Quantità in magazzino', 's3 half', p.scorta == null ? 1 : p.scorta, '', 'number', 'step="1" min="0"') +
        '<div class="field s3"><span class="field-label">Visibilità</span><label class="check" style="margin-top:14px"><input type="checkbox" name="attivo"' + (p.attivo === false ? '' : ' checked') + '><span>Visibile nel negozio</span></label></div>' +
      '</div>' +
    '</div>' +
    '<div class="actions"><button class="btn" type="submit">' + (nuovo ? 'Aggiungi al negozio' : 'Salva le modifiche') + '</button><button class="linkbtn" type="button" data-annulla>Annulla</button></div>' +
  '</form>';

  const form = document.getElementById('f-prodotto');
  let foto = p.foto || '';
  form.querySelector('#p-foto').addEventListener('change', async e => {
    const file = e.target.files[0];
    if (!file) return;
    const box = document.getElementById('p-anteprima');
    box.innerHTML = '<span>Preparo la foto…</span>';
    try { foto = await fotoDaFile(file); box.innerHTML = '<img src="' + foto + '" alt="">'; }
    catch (err) { box.innerHTML = '<span>' + escapeHtml(err.message) + '</span>'; }
  });
  form.querySelector('[data-annulla]').addEventListener('click', () => { modifica = null; pannelloProdotti(); });
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const v = n => form[n].value.trim();
    const prezzo = Number(v('prezzo').replace(',', '.')), scorta = parseInt(v('scorta'), 10);
    const ok = [
      chk(form, 'nome', v('nome').length >= 2, 'Scrivi il nome.'),
      chk(form, 'prezzo', prezzo > 0, 'Inserisci un prezzo valido.'),
      chk(form, 'scorta', Number.isInteger(scorta) && scorta >= 0, 'Inserisci un numero intero (0 o più).')
    ].every(Boolean);
    const errBox = document.getElementById('p-errore');
    errBox.textContent = foto ? '' : 'Carica una foto della borsa.';
    if (!ok || !foto) return;
    const dati = {
      nome: v('nome'), numero: v('numero'), categoria: v('categoria'), descrizione: v('descrizione'),
      prezzo: Math.round(prezzo * 100) / 100, scorta, attivo: form.attivo.checked, foto
    };
    if (nuovo) dati.posizione = listaProdotti().reduce((m, x) => Math.max(m, x.posizione || 0), -1) + 1;
    const btn = form.querySelector('[type=submit]');
    btn.disabled = true; btn.textContent = 'Salvataggio…';
    try {
      await backend.saveProduct(p.id || null, dati);
      await caricaProdotti();
      modifica = null; avviso(nuovo ? 'Borsa aggiunta al negozio' : 'Modifiche salvate', true); disegna();
    } catch (err) {
      btn.disabled = false; btn.textContent = nuovo ? 'Aggiungi al negozio' : 'Salva le modifiche';
      errBox.textContent = messaggioErrore(err);
    }
  });
}

function campo(name, label, cls, value, ph, type, extra) {
  return '<div class="field ' + cls + '"><label for="p-' + name + '">' + label + '</label>' +
    '<input id="p-' + name + '" name="' + name + '" type="' + (type || 'text') + '" value="' + escapeHtml(value == null ? '' : value) + '" placeholder="' + escapeHtml(ph || '') + '" ' + (extra || '') + '>' +
    '<p class="field-error"></p></div>';
}
function chk(form, name, valid, text) {
  const f = form[name].closest('.field');
  f.classList.toggle('has-error', !valid);
  f.querySelector('.field-error').textContent = valid ? '' : text;
  return valid;
}

/* ---------- Magazzino ---------- */

function pannelloMagazzino() {
  const lista = listaProdotti();
  panel().innerHTML =
    '<p class="adm-muted" style="margin:0 0 18px">Quando un cliente ordina, la quantità scende da sola. Con 0 la borsa compare come “Esaurito” e non si può ordinare.</p>' +
    (lista.length ? '<ul class="adm-stock">' + lista.map(p =>
      '<li class="adm-stock-row' + (p.scorta <= 0 ? ' is-out' : p.scorta === 1 ? ' is-low' : '') + '">' +
        '<img src="' + escapeHtml(p.foto) + '" alt="">' +
        '<div><strong>' + escapeHtml(p.nome) + (p.numero ? ' <span class="num">' + escapeHtml(p.numero) + '</span>' : '') + '</strong>' +
          '<span class="adm-muted">' + (p.attivo ? (p.scorta > 0 ? 'Disponibile' : 'Esaurito') : 'Nascosto dal negozio') + '</span></div>' +
        '<div class="adm-stepper"><button type="button" data-step="-1" data-id="' + escapeHtml(p.id) + '" aria-label="Togli uno">−</button>' +
          '<input type="number" min="0" step="1" value="' + p.scorta + '" data-scorta="' + escapeHtml(p.id) + '" aria-label="Quantità di ' + escapeHtml(p.nome) + '">' +
          '<button type="button" data-step="1" data-id="' + escapeHtml(p.id) + '" aria-label="Aggiungi uno">+</button></div>' +
        '<button class="btn btn-sm" type="button" data-salva="' + escapeHtml(p.id) + '" hidden>Salva</button>' +
      '</li>').join('') + '</ul>'
    : '<p class="adm-empty">Il catalogo è vuoto: aggiungi le borse dalla scheda Prodotti.</p>');

  const input = id => panel().querySelector('[data-scorta="' + CSS.escape(id) + '"]');
  const segnaModificato = id => {
    const p = listaProdotti().find(x => x.id === id);
    panel().querySelector('[data-salva="' + CSS.escape(id) + '"]').hidden = Number(input(id).value) === p.scorta;
  };
  panel().querySelectorAll('[data-step]').forEach(b => b.addEventListener('click', () => {
    const i = input(b.dataset.id);
    i.value = Math.max(0, (parseInt(i.value, 10) || 0) + Number(b.dataset.step));
    segnaModificato(b.dataset.id);
  }));
  panel().querySelectorAll('[data-scorta]').forEach(i => i.addEventListener('input', () => segnaModificato(i.dataset.scorta)));
  panel().querySelectorAll('[data-salva]').forEach(b => b.addEventListener('click', async () => {
    const n = parseInt(input(b.dataset.salva).value, 10);
    if (!Number.isInteger(n) || n < 0) { avviso('Inserisci un numero intero (0 o più)'); return; }
    b.disabled = true;
    try { await backend.setStock(b.dataset.salva, n); await caricaProdotti(); avviso('Magazzino aggiornato', true); disegna(); }
    catch (err) { b.disabled = false; avviso(messaggioErrore(err)); }
  }));
}

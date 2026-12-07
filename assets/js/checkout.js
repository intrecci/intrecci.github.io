/* Intrecci – pagina Checkout: dati di spedizione, pagamento, invio ordine */
import {
  backend, carrello, caricaProdotti, config, initHeader, mountCaptcha, inviaEmailOrdine,
  messaggioErrore, numeroOrdine, euro, escapeHtml
} from './negozio-core.js';

initHeader();

const app = document.getElementById('checkout-app');
let user = null;
let view = '';
let captcha = null;

/* ---------- Riepilogo ---------- */

function riepilogo() {
  const righe = carrello.righe();
  return '<aside class="summary" aria-label="Riepilogo ordine"><h2>Riepilogo</h2><ul class="cart-lines" style="padding:0">' +
    righe.map(r => '<li class="cart-line"><img src="' + escapeHtml(r.prodotto.foto) + '" alt="">' +
      '<div><div class="cart-line-name">' + escapeHtml(r.prodotto.nome) + (r.prodotto.numero ? '<span class="num">' + escapeHtml(r.prodotto.numero) + '</span>' : '') + '</div>' +
      '<div class="cart-line-price">Quantità ' + r.qta + '</div></div><span class="price">' + euro(r.subtotale) + '</span></li>').join('') +
    '</ul><div class="sum-row muted-row"><span>Spedizione</span><span>da concordare</span></div>' +
    '<div class="sum-row"><span>Totale prodotti</span><strong>' + euro(carrello.totale()) + '</strong></div>' +
    '<p class="sum-note" style="margin-top:14px"><a href="negozio.html#carrello">Modifica il carrello</a></p></aside>';
}

/* ---------- Viste ---------- */

function card(inner) { return '<div class="card">' + inner + '</div>'; }

function viewEmpty() {
  app.innerHTML = card('<h2>Il carrello è vuoto</h2><p>Scegli la tua borsa dal negozio e torna qui per completare l’ordine.</p><div class="actions"><a class="btn" href="negozio.html">Vai al negozio</a></div>');
}
function viewLogin() {
  app.innerHTML = card('<p class="eyebrow">Quasi fatto</p><h2>Accedi per ordinare</h2><p>Per inviare l’ordine serve un account con l’email confermata: così ricevi la conferma e puoi seguire i tuoi ordini.</p>' +
    '<div class="actions"><a class="btn" href="account.html?next=checkout">Accedi</a><a class="linkbtn" href="account.html?next=checkout&amp;tab=registrati">Crea un account</a></div>');
}
function viewVerify() {
  app.innerHTML = card('<p class="eyebrow">Un ultimo passo</p><h2>Conferma la tua email</h2><p>Apri il link che ti abbiamo inviato a <strong>' + escapeHtml(user.email) + '</strong>: appena confermi, questa pagina va avanti da sola.</p>' +
    '<div class="actions"><a class="btn" href="account.html?next=checkout">Vai al tuo account</a></div>');
  // ricontrolla da solo finché l'email non risulta confermata
  const t = setInterval(async () => {
    if (view !== 'verify') { clearInterval(t); return; }
    if (document.hidden) return;
    try { const u = await backend.refresh(); if (u && u.verificato) { clearInterval(t); user = u; render(); } } catch (e) {}
  }, 4000);
}

function f(name, label, cls, type, auto, value) {
  return '<div class="field ' + (cls || '') + '"><label for="c-' + name + '">' + label + '</label>' +
    '<input id="c-' + name + '" name="' + name + '" type="' + (type || 'text') + '" autocomplete="' + (auto || 'off') + '" value="' + escapeHtml(value || '') + '" required>' +
    '<p class="field-error"></p></div>';
}

function viewForm() {
  const n = config.negozio;
  app.innerHTML = '<div class="checkout-grid"><form id="f-ordine" novalidate>' +
    '<p class="form-msg is-error" id="co-error" role="alert"></p>' +
    '<section class="co-section"><div class="co-head"><span class="num">//01</span><h2>Dati per la spedizione</h2></div><div class="form-grid">' +
      f('nome', 'Nome e cognome <small>presente anche sul campanello</small>', '', 'text', 'name', user.nome) +
      f('indirizzo', 'Indirizzo', 's4', 'text', 'address-line1') +
      f('civico', 'Numero civico', 's2 half', 'text', 'off') +
      f('cap', 'CAP', 's2 half', 'text', 'postal-code') +
      f('citta', 'Città', 's2', 'text', 'address-level2') +
      f('provincia', 'Provincia <small>es. MI</small>', 's2 half', 'text', 'address-level1') +
      f('email', 'Email', 's3', 'email', 'email', user.email) +
      f('telefono', 'Numero di telefono', 's3', 'tel', 'tel') +
    '</div></section>' +
    '<section class="co-section"><div class="co-head"><span class="num">//02</span><h2>Pagamento <em>anticipato</em></h2></div>' +
      '<div class="pay-options" role="radiogroup" aria-label="Metodo di pagamento">' +
        '<label class="pay-option"><input type="radio" name="pagamento" value="paypal"><span class="pay-box"><span class="pay-name">PayPal</span><span class="pay-detail">a ' + escapeHtml(n.paypal) + '</span></span></label>' +
        '<label class="pay-option"><input type="radio" name="pagamento" value="bonifico"><span class="pay-box"><span class="pay-name">Bonifico bancario</span><span class="pay-detail">IBAN ' + escapeHtml(n.iban) + '</span></span></label>' +
      '</div><p class="field-error" id="pay-error"></p>' +
      '<p class="sum-note" style="margin-top:14px">Paghi dopo che ti abbiamo confermato l’ordine e le spese di spedizione.</p>' +
    '</section>' +
    '<section class="co-section"><div class="co-head"><span class="num">//03</span><h2>Note <em>facoltative</em></h2></div>' +
      '<div class="field"><label for="c-note">Personalizzazioni, ricamo, richieste</label><textarea id="c-note" name="note" maxlength="500"></textarea></div>' +
    '</section>' +
    '<div class="co-submit">' +
      '<div class="field"><label class="check"><input type="checkbox" name="termini"><span>Ho letto e accetto i <a href="index.html#termini" target="_blank" rel="noopener">Termini</a> e la <a href="index.html#privacy" target="_blank" rel="noopener">Privacy Policy</a>.</span></label><p class="field-error"></p></div>' +
      '<div class="field"><div class="captcha"></div><p class="field-error" id="captcha-error"></p></div>' +
      '<button class="btn btn-block" type="submit">Invia l’ordine · ' + euro(carrello.totale()) + '</button>' +
    '</div></form>' + riepilogo() + '</div>';
  captcha = mountCaptcha(app.querySelector('.captcha'));
  document.getElementById('f-ordine').addEventListener('submit', invia);
}

function viewDone(ordine, emailErrore) {
  const emailOk = !emailErrore;
  const n = config.negozio;
  const dati = ordine.pagamento === 'paypal'
    ? 'PayPal a <strong>' + escapeHtml(n.paypal) + '</strong>'
    : 'IBAN <strong>' + escapeHtml(n.iban) + '</strong><br>intestato a ' + escapeHtml(n.intestatario);
  document.querySelector('.page-head').hidden = true;
  app.innerHTML = '<div class="done"><p class="eyebrow">Ordine inviato</p><h2 class="section-title">Grazie, ' + escapeHtml(ordine.cliente.nome.split(' ')[0]) + '!</h2>' +
    '<p class="order-no">' + escapeHtml(ordine.numero) + '</p>' +
    '<ol class="steps">' +
      '<li><span>' + (emailOk
        ? 'Ti abbiamo inviato il riepilogo a <strong>' + escapeHtml(ordine.cliente.email) + '</strong>.'
        : 'L’ordine è registrato, ma l’email di riepilogo non è partita: lo trovi comunque nel tuo account.' +
          '<br><small style="color:var(--gray)">Dettaglio tecnico: ' + escapeHtml(emailErrore) + '</small>') + '</span></li>' +
      '<li><span>Ti scriviamo per confermare tempi di realizzazione e spese di spedizione.</span></li>' +
      '<li><span>Poi paghi il totale con ' + (ordine.pagamento === 'paypal' ? 'PayPal' : 'bonifico') + ', indicando nella causale il numero d’ordine.<div class="pay-data">' + dati + '</div></span></li>' +
      '<li><span>Realizziamo la tua borsa a mano e te la spediamo.</span></li>' +
    '</ol><div class="actions" style="justify-content:center"><a class="btn" href="account.html">I miei ordini</a><a class="linkbtn" href="negozio.html">Torna al negozio</a></div></div>';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ---------- Invio ---------- */

function check(form, name, valid, text) {
  const el = form.querySelector('[name="' + name + '"]').closest('.field');
  el.classList.toggle('has-error', !valid);
  el.querySelector('.field-error').textContent = valid ? '' : text;
  return valid;
}

async function invia(e) {
  e.preventDefault();
  const form = e.target;
  const v = name => form[name].value.trim();
  const email = v('email'), tel = v('telefono');
  const ok = [
    check(form, 'nome', v('nome').length >= 3, 'Scrivi nome e cognome.'),
    check(form, 'indirizzo', v('indirizzo').length >= 3, 'Scrivi l’indirizzo.'),
    check(form, 'civico', v('civico').length >= 1, 'Manca il civico.'),
    check(form, 'cap', /^\d{5}$/.test(v('cap')), 'Il CAP ha 5 cifre.'),
    check(form, 'citta', v('citta').length >= 2, 'Scrivi la città.'),
    check(form, 'provincia', /^[A-Za-z]{2}$/.test(v('provincia')), 'Sigla di 2 lettere.'),
    check(form, 'email', /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email), 'Inserisci un’email valida.'),
    check(form, 'telefono', /^[+\d\s().-]{6,20}$/.test(tel) && tel.replace(/\D/g, '').length >= 6, 'Inserisci un numero valido.'),
    check(form, 'termini', form.termini.checked, 'Serve la tua conferma per inviare l’ordine.')
  ].every(Boolean);
  const pay = form.querySelector('[name=pagamento]:checked');
  document.getElementById('pay-error').textContent = pay ? '' : 'Scegli come pagare.';
  const token = captcha.token();
  document.getElementById('captcha-error').textContent = token ? '' : 'Conferma di non essere un robot.';
  if (!ok || !pay || !token) {
    const first = form.querySelector('.has-error input, .has-error textarea');
    if (first) first.focus();
    return;
  }

  const righe = carrello.righe();
  const ordine = {
    numero: numeroOrdine(),
    uid: user.uid,
    cliente: {
      nome: v('nome'), indirizzo: v('indirizzo'), civico: v('civico'), cap: v('cap'),
      citta: v('citta'), provincia: v('provincia').toUpperCase(), email, telefono: tel
    },
    articoli: righe.map(r => ({ id: r.prodotto.id, nome: r.prodotto.nome + (r.prodotto.numero ? ' ' + r.prodotto.numero : ''), prezzo: r.prodotto.prezzo, qta: r.qta })),
    totale: carrello.totale(),
    pagamento: pay.value,
    spedizione: 'da concordare',
    note: v('note'),
    stato: 'ricevuto'
  };

  const btn = form.querySelector('[type=submit]');
  btn.disabled = true; btn.textContent = 'Invio in corso…';
  const errBox = document.getElementById('co-error');
  errBox.textContent = '';
  let salvato;
  try {
    // l'ordine scala il magazzino: prezzi e disponibilità vengono riletti dal catalogo
    salvato = await backend.createOrder(ordine);
  } catch (err) {
    errBox.textContent = messaggioErrore(err);
    btn.disabled = false; btn.textContent = 'Invia l’ordine · ' + euro(ordine.totale);
    captcha.reset();
    if (err.code === 'scorta' || err.code === 'non-disponibile') caricaProdotti().catch(() => {});
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }
  let emailErrore = '';
  try { await inviaEmailOrdine(salvato, token); } catch (err) { emailErrore = err.message || String(err); }
  view = 'done'; // prima di svuotare il carrello, così non si torna alla vista "carrello vuoto"
  carrello.clear();
  viewDone(salvato, emailErrore);
}

/* ---------- Stato ---------- */

function render() {
  if (view === 'done') return;
  const next = !carrello.count() ? 'empty' : !user ? 'login' : !user.verificato ? 'verify' : 'form';
  if (next === view) return; // non ridisegnare il modulo mentre lo si compila
  view = next;
  ({ empty: viewEmpty, login: viewLogin, verify: viewVerify, form: viewForm })[next]();
}

// il riepilogo ha bisogno del catalogo (prezzi e scorte aggiornati)
caricaProdotti().catch(err => console.warn(err)).then(() => {
  backend.onUser(async u => {
    user = u && !u.verificato ? await backend.refresh() : u;
    render();
  });
  window.addEventListener('carrello', () => {
    // se il carrello cambia (es. scorta esaurita) ridisegna anche il riepilogo
    if (view === 'form') { const s = document.querySelector('.summary'); if (s) s.outerHTML = riepilogo(); }
    render();
  });
});

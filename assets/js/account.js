/* Intrecci – pagina Account: accesso, registrazione, conferma email, ordini */
import { backend, initHeader, mountCaptcha, messaggioErrore, euro, escapeHtml, isDemo, isAdmin } from './negozio-core.js';

initHeader();

const app = document.getElementById('account-app');
const params = new URLSearchParams(location.search);
const next = { checkout: 'checkout.html', admin: 'admin.html' }[params.get('next')] || null; // solo destinazioni interne
let tab = params.get('tab') === 'registrati' ? 'registrati' : 'accedi';
let notice = params.get('verificata') ? { ok: true, text: 'Email confermata! Accedi per continuare.' } : null;
let captcha = null;

const STATI = { ricevuto: 'Ricevuto', in_lavorazione: 'In lavorazione', pagato: 'Pagato', spedito: 'Spedito', annullato: 'Annullato' };

function msg(n) { return n ? '<p class="form-msg ' + (n.ok ? 'is-ok' : 'is-error') + '" role="status">' + escapeHtml(n.text) + '</p>' : ''; }
function busy(form, on) { const b = form.querySelector('[type=submit]'); if (b) { b.disabled = on; b.dataset.label = b.dataset.label || b.textContent; b.textContent = on ? 'Attendi…' : b.dataset.label; } }
function fieldError(form, name, text) {
  const f = form.querySelector('[name="' + name + '"]').closest('.field');
  f.classList.toggle('has-error', !!text);
  f.querySelector('.field-error').textContent = text || '';
}
function check(form, name, valid, text) { fieldError(form, name, valid ? '' : text); return valid; }

/* ---------- Viste ---------- */

function viewAuth() {
  app.innerHTML =
    '<div class="card">' +
      '<div class="tabs" role="tablist">' +
        '<button class="tab" role="tab" type="button" data-tab="accedi" aria-selected="' + (tab === 'accedi') + '">Accedi</button>' +
        '<button class="tab" role="tab" type="button" data-tab="registrati" aria-selected="' + (tab === 'registrati') + '">Registrati</button>' +
      '</div>' + msg(notice) +
      (tab === 'accedi' ? formAccedi() : formRegistrati()) +
    '</div>';
  notice = null;
  app.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => { tab = b.dataset.tab; viewAuth(); }));
  if (tab === 'registrati') captcha = mountCaptcha(app.querySelector('.captcha'));
  bindForms();
}

function formAccedi() {
  return '<form class="stack" id="f-accedi" novalidate>' +
    (next ? '<p class="form-msg">Accedi per completare il tuo ordine.</p>' : '') +
    field('email', 'Email', 'email', 'email') +
    field('password', 'Password', 'password', 'current-password') +
    '<button class="btn btn-block" type="submit">Accedi</button>' +
    '<p style="margin:0;text-align:center"><button class="linkbtn" type="button" data-view="reset">Password dimenticata?</button></p>' +
  '</form>';
}

function formRegistrati() {
  return '<form class="stack" id="f-registrati" novalidate>' +
    field('nome', 'Nome e cognome', 'text', 'name') +
    field('email', 'Email', 'email', 'email') +
    field('password', 'Password <small>almeno 6 caratteri</small>', 'password', 'new-password') +
    '<div class="field"><label class="check"><input type="checkbox" name="privacy"><span>Ho letto la <a href="index.html#privacy" target="_blank" rel="noopener">Privacy Policy</a> e i <a href="index.html#termini" target="_blank" rel="noopener">Termini</a>.</span></label><p class="field-error"></p></div>' +
    '<div class="field"><div class="captcha"></div><p class="field-error" data-captcha-error></p></div>' +
    '<button class="btn btn-block" type="submit">Crea account</button>' +
  '</form>';
}

function field(name, label, type, auto, prefisso) {
  const id = (prefisso || 'a') + '-' + name;
  return '<div class="field"><label for="' + id + '">' + label + '</label>' +
    '<input id="' + id + '" name="' + name + '" type="' + type + '" autocomplete="' + auto + '" required>' +
    '<p class="field-error"></p></div>';
}

function viewReset() {
  app.innerHTML = '<div class="card"><h2>Password dimenticata</h2>' +
    '<p>Scrivi la tua email: ti mandiamo un link per sceglierne una nuova.</p>' +
    '<form class="stack" id="f-reset" novalidate>' + field('email', 'Email', 'email', 'email') +
    '<button class="btn btn-block" type="submit">Invia il link</button>' +
    '<p style="margin:0;text-align:center"><button class="linkbtn" type="button" data-view="auth">Torna all’accesso</button></p></form></div>';
  bindForms();
}

function viewVerify(u) {
  app.innerHTML = '<div class="card"><p class="eyebrow">Un ultimo passo</p><h2>Conferma la tua email</h2>' + msg(notice) +
    '<p>Ti abbiamo inviato un’email a <strong>' + escapeHtml(u.email) + '</strong>. Apri il link che trovi dentro per attivare l’account, poi torna qui.</p>' +
    '<p style="color:var(--gray);font-size:14px">Non la trovi? Controlla anche la cartella Spam o Promozioni. Appena confermi, questa pagina va avanti da sola.</p>' +
    '<div class="actions">' +
      '<button class="btn" type="button" data-act="check">Ho confermato</button>' +
      '<button class="linkbtn" type="button" data-act="resend">Invia di nuovo l’email</button>' +
      '<button class="linkbtn" type="button" data-act="logout">Esci</button>' +
    '</div>' +
    (isDemo ? '<p class="form-msg" style="margin-top:24px">Modalità prova: nessuna email viene inviata. <button class="linkbtn" type="button" data-act="demo-verify">Simula il clic sul link di conferma</button></p>' : '') +
  '</div>';
  notice = null;
}

async function viewProfile(u) {
  if (next) { location.replace(next); return; }
  app.innerHTML = '<div class="card wide-card">' + msg(notice) +
    '<p class="eyebrow">Ciao</p><h2>' + escapeHtml(u.nome || u.email) + '</h2><p style="color:var(--gray)">' + escapeHtml(u.email) + '</p>' +
    '<div class="actions">' + (isAdmin(u) ? '<a class="btn" href="admin.html">Area admin</a><a class="linkbtn" href="negozio.html">Negozio</a>' : '<a class="btn" href="negozio.html">Vai al negozio</a>') +
    '<button class="linkbtn" type="button" data-act="logout">Esci</button></div>' +
    '<div class="co-head" style="margin:48px 0 0"><span class="num">//01</span><h2 style="font-size:1.9rem">I miei ordini</h2></div>' +
    '<ul class="orders" id="orders"><li class="order-row"><span class="muted">Caricamento…</span></li></ul>' +
    sezioneSicurezza(u) +
  '</div>';
  notice = null;
  bindSicurezza(u);
  try {
    const ordini = await backend.myOrders();
    document.getElementById('orders').innerHTML = ordini.length ? ordini.map(o =>
      '<li class="order-row"><strong>' + escapeHtml(o.numero) + '</strong><span class="badge">' + (STATI[o.stato] || escapeHtml(o.stato || '')) + '</span>' +
      '<span class="muted">' + (o.creato ? o.creato.toLocaleDateString('it-IT') : '') + ' · ' + o.articoli.map(a => a.qta + '× ' + escapeHtml(a.nome)).join(', ') + '</span>' +
      '<span>' + euro(o.totale) + '</span></li>').join('')
      : '<li class="order-row"><span class="muted">Non hai ancora fatto ordini.</span></li>';
  } catch (err) {
    document.getElementById('orders').innerHTML = '<li class="order-row"><span class="muted">' + escapeHtml(messaggioErrore(err)) + '</span></li>';
  }
}

/* ---------- Sicurezza: cambio password ed eliminazione account ---------- */

function sezioneSicurezza(u) {
  return '<div class="co-head" style="margin:56px 0 0"><span class="num">//02</span><h2 style="font-size:1.9rem">Sicurezza</h2></div>' +
    '<div class="security">' +
      '<details class="sec-item"><summary>Cambia password</summary>' +
        '<form class="stack" id="f-password" novalidate>' +
          '<p class="form-msg" id="pw-msg" role="status"></p>' +
          field('attuale', 'Password attuale', 'password', 'current-password', 'pw') +
          field('nuova', 'Nuova password <small>almeno 6 caratteri</small>', 'password', 'new-password', 'pw') +
          '<button class="btn" type="submit">Salva la nuova password</button>' +
        '</form></details>' +
      '<details class="sec-item sec-danger"><summary>Elimina account</summary>' +
        (isAdmin(u)
          ? '<p class="sec-text">L’account del negozio non si può eliminare da qui: serve per entrare nell’area admin.</p>'
          : '<form class="stack" id="f-elimina" novalidate>' +
              '<p class="sec-text">L’account viene cancellato definitivamente e non potrai più accedere. Gli ordini già fatti restano registrati per gli obblighi di legge (ad esempio fiscali).</p>' +
              '<p class="form-msg is-error" id="del-msg" role="alert"></p>' +
              field('attuale', 'Password attuale', 'password', 'current-password', 'del') +
              '<div class="field"><label class="check"><input type="checkbox" name="conferma"><span>Ho capito: voglio eliminare il mio account.</span></label><p class="field-error"></p></div>' +
              '<button class="btn btn-danger" type="submit">Elimina il mio account</button>' +
            '</form>') +
      '</details>' +
    '</div>';
}

function bindSicurezza(u) {
  const fp = document.getElementById('f-password');
  fp.addEventListener('submit', async e => {
    e.preventDefault();
    const box = document.getElementById('pw-msg');
    box.textContent = ''; box.className = 'form-msg';
    const ok = [
      check(fp, 'attuale', fp.attuale.value.length > 0, 'Inserisci la password attuale.'),
      check(fp, 'nuova', fp.nuova.value.length >= 6, 'La nuova password deve avere almeno 6 caratteri.')
    ].every(Boolean);
    if (!ok) return;
    busy(fp, true);
    try {
      await backend.changePassword(fp.attuale.value, fp.nuova.value);
      fp.reset(); box.className = 'form-msg is-ok'; box.textContent = 'Password aggiornata.';
    } catch (err) {
      box.className = 'form-msg is-error';
      box.textContent = /invalid-credential|wrong-password/.test(err.code || '') ? 'La password attuale non è corretta.' : messaggioErrore(err);
    }
    busy(fp, false);
  });

  const fd = document.getElementById('f-elimina');
  if (!fd) return;
  fd.addEventListener('submit', async e => {
    e.preventDefault();
    const box = document.getElementById('del-msg');
    box.textContent = '';
    const ok = [
      check(fd, 'attuale', fd.attuale.value.length > 0, 'Inserisci la password attuale.'),
      check(fd, 'conferma', fd.conferma.checked, 'Spunta la casella per confermare.')
    ].every(Boolean);
    if (!ok) return;
    busy(fd, true);
    try {
      await backend.deleteAccount(fd.attuale.value);
      notice = { ok: true, text: 'Il tuo account è stato eliminato.' };
      tab = 'accedi'; viewAuth();
    } catch (err) {
      busy(fd, false);
      box.textContent = /invalid-credential|wrong-password/.test(err.code || '') ? 'La password attuale non è corretta.' : messaggioErrore(err);
    }
  });
}

/* ---------- Azioni ---------- */

function bindForms() {
  app.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => (b.dataset.view === 'reset' ? viewReset() : viewAuth())));

  const login = document.getElementById('f-accedi');
  if (login) login.addEventListener('submit', async e => {
    e.preventDefault();
    const email = login.email.value.trim(), pw = login.password.value;
    fieldError(login, 'email', email ? '' : 'Inserisci la tua email.');
    fieldError(login, 'password', pw ? '' : 'Inserisci la password.');
    if (!email || !pw) return;
    busy(login, true);
    try { await backend.signIn(email, pw); } catch (err) { notice = { text: messaggioErrore(err) }; viewAuth(); }
  });

  const signup = document.getElementById('f-registrati');
  if (signup) signup.addEventListener('submit', async e => {
    e.preventDefault();
    const nome = signup.nome.value.trim(), email = signup.email.value.trim(), pw = signup.password.value;
    const ok = [
      check(signup, 'nome', nome.length >= 2, 'Scrivi nome e cognome.'),
      check(signup, 'email', /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email), 'Inserisci un’email valida.'),
      check(signup, 'password', pw.length >= 6, 'La password deve avere almeno 6 caratteri.'),
      check(signup, 'privacy', signup.privacy.checked, 'Serve la tua conferma per creare l’account.')
    ].every(Boolean);
    const capErr = signup.querySelector('[data-captcha-error]');
    const token = captcha && captcha.token();
    capErr.textContent = token ? '' : 'Conferma di non essere un robot.';
    if (!ok || !token) return;
    busy(signup, true);
    try {
      await backend.signUp(nome, email, pw);
      notice = { ok: true, text: 'Account creato.' };
    } catch (err) {
      notice = { text: messaggioErrore(err) };
      viewAuth();
    }
  });

  const reset = document.getElementById('f-reset');
  if (reset) reset.addEventListener('submit', async e => {
    e.preventDefault();
    const email = reset.email.value.trim();
    fieldError(reset, 'email', email ? '' : 'Inserisci la tua email.');
    if (!email) return;
    busy(reset, true);
    try { await backend.resetPassword(email); } catch (err) { /* per privacy la risposta è sempre la stessa */ }
    notice = { ok: true, text: 'Se l’email è registrata, riceverai a breve il link per cambiare password.' };
    tab = 'accedi'; viewAuth();
  });
}

app.addEventListener('click', async e => {
  const act = e.target.closest('[data-act]');
  if (!act) return;
  try {
    if (act.dataset.act === 'logout') { await backend.signOut(); tab = 'accedi'; }
    if (act.dataset.act === 'resend') { await backend.resendVerification(); notice = { ok: true, text: 'Email inviata di nuovo.' }; render(await backend.refresh()); }
    if (act.dataset.act === 'check') {
      const u = await backend.refresh();
      if (u && !u.verificato) notice = { text: 'Non risulta ancora confermata: apri il link nell’email e riprova.' };
      render(u);
    }
    if (act.dataset.act === 'demo-verify') backend.confermaEmailProva();
  } catch (err) { notice = { text: messaggioErrore(err) }; render(await backend.refresh()); }
});

// La conferma avviene cliccando il link nell'email, spesso in un'altra scheda o sul telefono:
// finché la pagina chiede la conferma, ricontrolliamo da soli ogni pochi secondi e al ritorno sulla scheda.
let attesa = null;
async function controllaConferma() {
  if (document.hidden) return;
  try {
    const u = await backend.refresh();
    if (u && u.verificato) { fermaAttesa(); notice = { ok: true, text: 'Email confermata!' }; render(u); }
  } catch (e) {}
}
function avviaAttesa() { if (!attesa) attesa = setInterval(controllaConferma, 4000); }
function fermaAttesa() { clearInterval(attesa); attesa = null; }
window.addEventListener('focus', () => { if (attesa) controllaConferma(); });
document.addEventListener('visibilitychange', () => { if (attesa && !document.hidden) controllaConferma(); });

function render(u) {
  if (!u) { fermaAttesa(); return viewAuth(); }
  if (!u.verificato) { avviaAttesa(); return viewVerify(u); }
  fermaAttesa();
  return viewProfile(u);
}

/* ---------- Link dalle email di Firebase (conferma email, nuova password) ---------- */

const mode = params.get('mode'), oobCode = params.get('oobCode');

function viewEsito(eyebrow, titolo, testo, azioni) {
  app.innerHTML = '<div class="card"><p class="eyebrow">' + eyebrow + '</p><h2>' + titolo + '</h2><p>' + testo + '</p>' +
    '<div class="actions">' + azioni + '</div></div>';
}

async function gestisciLink() {
  app.innerHTML = '<p class="section-lead" style="text-align:center">Un momento…</p>';
  if (mode === 'verifyEmail') {
    try {
      await backend.applyEmailCode(oobCode);
      try { await backend.refresh(); } catch (e) {}
      viewEsito('Account attivo', 'Email confermata', 'Grazie! Il tuo account Intrecci è attivo: ora puoi ordinare le tue borse.',
        '<a class="btn" href="negozio.html">Vai al negozio</a><a class="linkbtn" href="account.html">Il mio account</a>');
    } catch (err) {
      viewEsito('Conferma email', 'Link non valido', escapeHtml(messaggioErrore(err)), '<a class="btn" href="account.html">Vai al tuo account</a>');
    }
    return;
  }
  if (mode === 'resetPassword') {
    let email;
    try { email = await backend.checkResetCode(oobCode); } catch (err) {
      viewEsito('Password', 'Link non valido', escapeHtml(messaggioErrore(err)), '<a class="btn" href="account.html">Torna all’accesso</a>');
      return;
    }
    app.innerHTML = '<div class="card"><p class="eyebrow">Password</p><h2>Scegli una nuova password</h2>' +
      '<p>Per l’account <strong>' + escapeHtml(email) + '</strong>.</p>' +
      '<form class="stack" id="f-nuova" novalidate>' + field('password', 'Nuova password <small>almeno 6 caratteri</small>', 'password', 'new-password') +
      '<button class="btn btn-block" type="submit">Salva la password</button></form></div>';
    const form = document.getElementById('f-nuova');
    form.addEventListener('submit', async e => {
      e.preventDefault();
      if (!check(form, 'password', form.password.value.length >= 6, 'La password deve avere almeno 6 caratteri.')) return;
      busy(form, true);
      try {
        await backend.confirmReset(oobCode, form.password.value);
        viewEsito('Password', 'Password aggiornata', 'Ora puoi accedere con la nuova password.', '<a class="btn" href="account.html">Accedi</a>');
      } catch (err) {
        busy(form, false);
        fieldError(form, 'password', messaggioErrore(err));
      }
    });
    return;
  }
  backend.onUser(render);
}

if (mode && oobCode) gestisciLink();
else backend.onUser(render);

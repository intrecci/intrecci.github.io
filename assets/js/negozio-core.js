/* Intrecci – negozio: catalogo e magazzino, carrello, account, ordini, admin, reCAPTCHA, email.
   Con le chiavi in config.js usa Firebase ed EmailJS; senza (o aprendo una pagina con ?prova)
   gira in "modalità prova", salvando tutto solo in questo browser. */
import { config } from './config.js';
import { catalogoIniziale } from './catalogo.js';

const FIREBASE = 'https://www.gstatic.com/firebasejs/10.12.2/';
const EMAILJS = 'https://cdn.jsdelivr.net/npm/@emailjs/browser@4.4.1/dist/email.min.js';

// ?prova nell'indirizzo attiva la modalità prova per questa scheda (utile per collaudare)
try { if (new URLSearchParams(location.search).has('prova')) sessionStorage.setItem('intrecci-prova', '1'); } catch (e) {}
const provaForzata = (() => { try { return sessionStorage.getItem('intrecci-prova') === '1'; } catch (e) { return false; } })();
export const isDemo = !config.firebase.apiKey || provaForzata;
export { config };

/* ---------- Utilità ---------- */

export const euro = n => Number(n || 0).toLocaleString('it-IT', { style: 'currency', currency: 'EUR' });

export function escapeHtml(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function store(key, fallback) {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch (e) { return fallback; }
}
function save(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const found = document.querySelector('script[src="' + src + '"]');
    if (found) { found.dataset.loaded ? resolve() : found.addEventListener('load', resolve); return; }
    const s = document.createElement('script');
    s.src = src; s.async = true;
    s.onload = () => { s.dataset.loaded = '1'; resolve(); };
    s.onerror = () => reject(new Error('Impossibile caricare ' + src));
    document.head.appendChild(s);
  });
}

function errore(code, message) { const e = new Error(message || code); e.code = code; return e; }

export function numeroOrdine() {
  const d = new Date();
  const ymd = String(d.getFullYear()).slice(2) + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
  const rnd = Math.random().toString(36).slice(2, 6).toUpperCase().padEnd(4, '0');
  return 'INT-' + ymd + '-' + rnd;
}

export function messaggioErrore(err) {
  if (err && (err.code === 'scorta' || err.code === 'non-disponibile')) return err.message;
  const code = (err && (err.code || err.message)) || '';
  const map = {
    'auth/email-already-in-use': 'Esiste già un account con questa email. Prova ad accedere.',
    'auth/invalid-email': 'L’indirizzo email non è valido.',
    'auth/missing-email': 'Inserisci la tua email.',
    'auth/weak-password': 'La password deve avere almeno 6 caratteri.',
    'auth/missing-password': 'Inserisci la password.',
    'auth/invalid-credential': 'Email o password non corretti.',
    'auth/wrong-password': 'Email o password non corretti.',
    'auth/requires-recent-login': 'Per sicurezza esci, rientra e riprova.',
    'auth/user-not-found': 'Email o password non corretti.',
    'auth/too-many-requests': 'Troppi tentativi. Riprova tra qualche minuto.',
    'auth/network-request-failed': 'Connessione assente. Controlla la rete e riprova.',
    'auth/expired-action-code': 'Il link è scaduto. Richiedine uno nuovo.',
    'auth/invalid-action-code': 'Il link non è più valido: forse è già stato usato. Richiedine uno nuovo.',
    'permission-denied': 'Operazione non consentita. Controlla di aver confermato l’email e riprova.'
  };
  for (const k in map) if (code.indexOf(k) !== -1) return map[k];
  return 'Qualcosa è andato storto. Riprova, oppure scrivici in Direct.';
}

export const isAdmin = u => !!u && u.verificato && (u.email || '').toLowerCase() === config.adminEmail.toLowerCase();

/* ---------- Catalogo (prodotti e scorte) ---------- */

let prodotti = [];
export const listaProdotti = () => prodotti;
export const trovaProdotto = id => prodotti.find(p => p.id === id);

export async function caricaProdotti() {
  prodotti = (await backend.listProducts()).sort((a, b) => (a.posizione || 0) - (b.posizione || 0));
  carrello.allinea();
  window.dispatchEvent(new CustomEvent('catalogo'));
  return prodotti;
}

/* ---------- Carrello (salvato nel browser) ---------- */

const CART = 'intrecci-carrello';

export const carrello = {
  read: () => store(CART, {}),
  write(c) { save(CART, c); window.dispatchEvent(new CustomEvent('carrello')); },
  max(id) { const p = trovaProdotto(id); return p ? Math.max(0, Math.min(p.scorta, 5)) : 5; },
  add(id) { const c = this.read(); c[id] = Math.min((c[id] || 0) + 1, this.max(id)); if (!c[id]) delete c[id]; this.write(c); },
  setQty(id, q) { const c = this.read(); q = Math.min(q, this.max(id)); if (q <= 0) delete c[id]; else c[id] = q; this.write(c); },
  clear() { this.write({}); },
  // dopo aver caricato il catalogo: toglie prodotti spariti/esauriti e rispetta le scorte
  allinea() {
    if (!prodotti.length) return;
    const c = this.read(); let cambiato = false;
    for (const id in c) {
      const p = trovaProdotto(id), max = p && p.attivo ? this.max(id) : 0;
      if (c[id] > max) { if (max) c[id] = max; else delete c[id]; cambiato = true; }
    }
    if (cambiato) this.write(c);
  },
  righe() {
    return Object.entries(this.read())
      .map(([id, qta]) => ({ prodotto: trovaProdotto(id), qta }))
      .filter(r => r.prodotto && r.prodotto.attivo)
      .map(r => ({ ...r, subtotale: r.prodotto.prezzo * r.qta }));
  },
  count() { return Object.values(this.read()).reduce((n, q) => n + q, 0); },
  totale() { return this.righe().reduce((n, r) => n + r.subtotale, 0); }
};
window.addEventListener('storage', e => { if (e.key === CART) window.dispatchEvent(new CustomEvent('carrello')); });

/* ---------- Firebase ---------- */

async function firebaseBackend() {
  const [{ initializeApp }, A, F] = await Promise.all([
    import(FIREBASE + 'firebase-app.js'),
    import(FIREBASE + 'firebase-auth.js'),
    import(FIREBASE + 'firebase-firestore.js')
  ]);
  const app = initializeApp(config.firebase);
  const auth = A.getAuth(app);
  auth.languageCode = 'it';
  const db = F.getFirestore(app);
  const utente = u => u && { uid: u.uid, email: u.email, nome: u.displayName || '', verificato: u.emailVerified };
  const linkConferma = () => ({ url: new URL('account.html?verificata=1', location.href).href });
  const conData = d => ({ id: d.id, ...d.data(), creato: d.data().creato && d.data().creato.toDate ? d.data().creato.toDate() : null });
  const perData = (a, b) => (b.creato || 0) - (a.creato || 0);

  return {
    demo: false,
    onUser: cb => A.onAuthStateChanged(auth, async u => {
      // dopo la conferma via link, ricarica lo stato e il pass dell'utente
      if (u && !u.emailVerified) {
        try { await A.reload(u); if (u.emailVerified) await u.getIdToken(true); } catch (e) {}
      }
      cb(utente(auth.currentUser));
    }),
    async signUp(nome, email, password) {
      const c = await A.createUserWithEmailAndPassword(auth, email, password);
      await A.updateProfile(c.user, { displayName: nome });
      await A.sendEmailVerification(c.user, linkConferma());
      return utente(c.user);
    },
    async signIn(email, password) { return utente((await A.signInWithEmailAndPassword(auth, email, password)).user); },
    signOut: () => A.signOut(auth),
    resendVerification: () => A.sendEmailVerification(auth.currentUser, linkConferma()),
    async refresh() {
      if (!auth.currentUser) return null;
      await A.reload(auth.currentUser);
      await auth.currentUser.getIdToken(true); // aggiorna "email verificata" anche per il database
      return utente(auth.currentUser);
    },
    resetPassword: email => A.sendPasswordResetEmail(auth, email, { url: new URL('account.html', location.href).href }),

    // operazioni delicate: prima si conferma la password attuale
    async changePassword(attuale, nuova) {
      const u = auth.currentUser;
      await A.reauthenticateWithCredential(u, A.EmailAuthProvider.credential(u.email, attuale));
      await A.updatePassword(u, nuova);
    },
    async deleteAccount(attuale) {
      const u = auth.currentUser;
      await A.reauthenticateWithCredential(u, A.EmailAuthProvider.credential(u.email, attuale));
      await A.deleteUser(u);
    },

    // link dalle email (pagina di conferma in stile Intrecci)
    applyEmailCode: code => A.applyActionCode(auth, code),
    checkResetCode: code => A.verifyPasswordResetCode(auth, code),
    confirmReset: (code, pw) => A.confirmPasswordReset(auth, code, pw),

    // catalogo
    async listProducts() { return (await F.getDocs(F.collection(db, 'prodotti'))).docs.map(d => ({ id: d.id, ...d.data() })); },

    // ordine + scarico magazzino in un'unica transazione: o tutto o niente
    async createOrder(ordine) {
      // il "pass" di accesso può essere precedente alla conferma dell'email: lo rinnoviamo
      if (auth.currentUser) await auth.currentUser.getIdToken(true);
      const orderRef = F.doc(F.collection(db, 'ordini'));
      return F.runTransaction(db, async tx => {
        const refs = ordine.articoli.map(a => F.doc(db, 'prodotti', a.id));
        const snaps = [];
        for (const r of refs) snaps.push(await tx.get(r));
        const articoli = ordine.articoli.map((a, i) => {
          const s = snaps[i], p = s.exists() ? s.data() : null;
          if (!p || !p.attivo) throw errore('non-disponibile', a.nome + ' non è più disponibile. Toglila dal carrello e riprova.');
          if (p.scorta < a.qta) throw errore('scorta', p.scorta
            ? 'Di ' + a.nome + ' sono rimasti solo ' + p.scorta + ' pezzi. Aggiorna la quantità e riprova.'
            : a.nome + ' è appena andata esaurita. Toglila dal carrello e riprova.');
          return { id: a.id, nome: p.nome + (p.numero ? ' ' + p.numero : ''), prezzo: p.prezzo, qta: a.qta };
        });
        const finale = { ...ordine, articoli, totale: articoli.reduce((n, a) => n + a.prezzo * a.qta, 0) };
        tx.set(orderRef, { ...finale, creato: F.serverTimestamp() });
        snaps.forEach((s, i) => tx.update(refs[i], { scorta: s.data().scorta - articoli[i].qta, ultimoOrdine: orderRef.id }));
        return { ...finale, id: orderRef.id };
      });
    },
    async myOrders() {
      const u = auth.currentUser;
      if (!u) return [];
      return (await F.getDocs(F.query(F.collection(db, 'ordini'), F.where('uid', '==', u.uid)))).docs.map(conData).sort(perData);
    },

    // admin
    async allOrders() { return (await F.getDocs(F.collection(db, 'ordini'))).docs.map(conData).sort(perData); },
    setOrderStatus: (id, stato) => F.updateDoc(F.doc(db, 'ordini', id), { stato }),
    deleteOrder: id => F.deleteDoc(F.doc(db, 'ordini', id)),
    async saveProduct(id, dati) {
      if (id) { await F.updateDoc(F.doc(db, 'prodotti', id), dati); return id; }
      return (await F.addDoc(F.collection(db, 'prodotti'), dati)).id;
    },
    deleteProduct: id => F.deleteDoc(F.doc(db, 'prodotti', id)),
    setStock: (id, scorta) => F.updateDoc(F.doc(db, 'prodotti', id), { scorta }),
    async importCatalog(lista) {
      const batch = F.writeBatch(db);
      lista.forEach(({ id, ...p }) => batch.set(F.doc(db, 'prodotti', id), p));
      await batch.commit();
    }
  };
}

/* ---------- Modalità prova (tutto in questo browser) ---------- */

function demoBackend() {
  const U = 'intrecci-prova-utenti', S = 'intrecci-prova-sessione', O = 'intrecci-prova-ordini', P = 'intrecci-prova-prodotti';
  const listeners = [];
  const utente = () => {
    const email = store(S, null); const u = email && store(U, {})[email];
    return u ? { uid: u.uid, email, nome: u.nome, verificato: u.verificato } : null;
  };
  const emit = () => listeners.forEach(cb => cb(utente()));
  const fail = code => { throw errore(code); };
  const wait = () => new Promise(r => setTimeout(r, 300));
  const prodottiProva = () => store(P, null) || catalogoIniziale.map(p => ({ ...p, scorta: 3 }));
  const salvaProdotti = l => save(P, l);
  const ordini = () => store(O, []).map(o => ({ ...o, creato: new Date(o.creato) }));
  const salvaOrdini = l => save(O, l.map(o => ({ ...o, creato: o.creato instanceof Date ? o.creato.toISOString() : o.creato })));
  const soloAdmin = () => { if (!isAdmin(utente())) fail('permission-denied'); };

  return {
    demo: true,
    onUser(cb) { listeners.push(cb); setTimeout(() => cb(utente())); },
    async signUp(nome, email, password) {
      await wait();
      email = email.trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) fail('auth/invalid-email');
      if (password.length < 6) fail('auth/weak-password');
      const users = store(U, {});
      if (users[email]) fail('auth/email-already-in-use');
      users[email] = { uid: 'prova-' + Date.now(), nome, password, verificato: false };
      save(U, users); save(S, email); emit();
      return utente();
    },
    async signIn(email, password) {
      await wait();
      email = email.trim().toLowerCase();
      const u = store(U, {})[email];
      if (!u || u.password !== password) fail('auth/invalid-credential');
      save(S, email); emit();
      return utente();
    },
    async signOut() { save(S, null); emit(); },
    async resendVerification() { await wait(); },
    async refresh() { return utente(); },
    async resetPassword() { await wait(); },
    async changePassword(attuale, nuova) {
      await wait();
      const users = store(U, {}), email = store(S, null);
      if (!users[email] || users[email].password !== attuale) fail('auth/invalid-credential');
      if (nuova.length < 6) fail('auth/weak-password');
      users[email].password = nuova; save(U, users);
    },
    async deleteAccount(attuale) {
      await wait();
      const users = store(U, {}), email = store(S, null);
      if (!users[email] || users[email].password !== attuale) fail('auth/invalid-credential');
      delete users[email]; save(U, users); save(S, null); emit();
    },
    async applyEmailCode() { fail('auth/invalid-action-code'); },
    async checkResetCode() { fail('auth/invalid-action-code'); },
    async confirmReset() { fail('auth/invalid-action-code'); },
    // solo in prova: simula il clic sul link dell'email di conferma
    confermaEmailProva() {
      const users = store(U, {}); const email = store(S, null);
      if (users[email]) { users[email].verificato = true; save(U, users); emit(); }
    },
    async listProducts() { return prodottiProva(); },
    async createOrder(ordine) {
      await wait();
      const u = utente();
      if (!u || !u.verificato) fail('permission-denied');
      const lista = prodottiProva();
      const articoli = ordine.articoli.map(a => {
        const p = lista.find(x => x.id === a.id);
        if (!p || !p.attivo) throw errore('non-disponibile', a.nome + ' non è più disponibile. Toglila dal carrello e riprova.');
        if (p.scorta < a.qta) throw errore('scorta', 'Di ' + a.nome + ' sono rimasti solo ' + p.scorta + ' pezzi. Aggiorna la quantità e riprova.');
        p.scorta -= a.qta;
        return { id: a.id, nome: p.nome + (p.numero ? ' ' + p.numero : ''), prezzo: p.prezzo, qta: a.qta };
      });
      salvaProdotti(lista);
      const finale = { ...ordine, articoli, totale: articoli.reduce((n, a) => n + a.prezzo * a.qta, 0), id: 'prova-' + Date.now() };
      salvaOrdini([{ ...finale, creato: new Date() }, ...ordini()]);
      return finale;
    },
    async myOrders() { const u = utente(); return ordini().filter(o => u && o.uid === u.uid); },
    async allOrders() { soloAdmin(); return ordini(); },
    async setOrderStatus(id, stato) { soloAdmin(); salvaOrdini(ordini().map(o => (o.id === id ? { ...o, stato } : o))); },
    async deleteOrder(id) { soloAdmin(); salvaOrdini(ordini().filter(o => o.id !== id)); },
    async saveProduct(id, dati) {
      soloAdmin(); const lista = prodottiProva();
      if (id) salvaProdotti(lista.map(p => (p.id === id ? { ...p, ...dati } : p)));
      else { id = 'prova-' + Date.now(); salvaProdotti([...lista, { id, ...dati }]); }
      return id;
    },
    async deleteProduct(id) { soloAdmin(); salvaProdotti(prodottiProva().filter(p => p.id !== id)); },
    async setStock(id, scorta) { soloAdmin(); salvaProdotti(prodottiProva().map(p => (p.id === id ? { ...p, scorta } : p))); },
    async importCatalog(lista) { soloAdmin(); salvaProdotti(lista); }
  };
}

export const backend = isDemo ? demoBackend() : await firebaseBackend();

/* ---------- Foto prodotto: ridotte nel browser prima del salvataggio ---------- */

export async function fotoDaFile(file, lato = 1200, maxCaratteri = 700000) {
  let bmp;
  try { bmp = await createImageBitmap(file); } catch (e) { throw errore('foto', 'Formato non supportato: usa una foto JPG o PNG.'); }
  let scala = Math.min(1, lato / Math.max(bmp.width, bmp.height)), q = 0.82;
  for (let i = 0; i < 8; i++) {
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * scala); c.height = Math.round(bmp.height * scala);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    const url = c.toDataURL('image/jpeg', q);
    if (url.length <= maxCaratteri) return url;
    if (q > 0.62) q -= 0.1; else scala *= 0.8;
  }
  throw errore('foto', 'La foto è troppo pesante: provane un’altra.');
}

/* ---------- reCAPTCHA "Non sono un robot" ---------- */

let captchaReady;
export function mountCaptcha(el) {
  if (!config.recaptchaSiteKey || isDemo) {
    el.innerHTML = '<label class="captcha-prova"><input type="checkbox"><span>Non sono un robot</span><small>reCAPTCHA · modalità prova</small></label>';
    const cb = el.querySelector('input');
    return { token: () => (cb.checked ? 'prova' : ''), reset: () => { cb.checked = false; } };
  }
  if (!captchaReady) {
    captchaReady = new Promise(resolve => { window.__intrecciCaptcha = resolve; });
    loadScript('https://www.google.com/recaptcha/api.js?onload=__intrecciCaptcha&render=explicit&hl=it');
  }
  let id;
  captchaReady.then(() => { id = window.grecaptcha.render(el, { sitekey: config.recaptchaSiteKey }); });
  return {
    token: () => (id === undefined ? '' : window.grecaptcha.getResponse(id)),
    reset: () => { if (id !== undefined) window.grecaptcha.reset(id); }
  };
}

/* ---------- Email di conferma ordine ---------- */

export function istruzioniPagamento(metodo) {
  const n = config.negozio;
  return metodo === 'paypal'
    ? 'PayPal a ' + n.paypal
    : 'Bonifico bancario – IBAN ' + n.iban + ' – intestato a ' + n.intestatario;
}

export async function inviaEmailOrdine(ordine, captchaToken) {
  const righe = ordine.articoli.map(a => a.qta + ' × ' + a.nome + ' — ' + euro(a.prezzo * a.qta)).join('\n');
  const params = {
    to_email: ordine.cliente.email,
    to_name: ordine.cliente.nome,
    numero_ordine: ordine.numero,
    data_ordine: new Date().toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' }),
    articoli: righe,
    totale: euro(ordine.totale),
    metodo_pagamento: ordine.pagamento === 'paypal' ? 'PayPal' : 'Bonifico bancario',
    istruzioni_pagamento: istruzioniPagamento(ordine.pagamento),
    indirizzo: ordine.cliente.indirizzo + ' ' + ordine.cliente.civico + ', ' + ordine.cliente.cap + ' ' + ordine.cliente.citta + ' (' + ordine.cliente.provincia + ')',
    telefono: ordine.cliente.telefono,
    note: ordine.note || '—',
    reply_to: config.negozio.email,
    'g-recaptcha-response': captchaToken
  };
  if (!config.emailjs.publicKey || isDemo) {
    console.info('[Intrecci · prova] email di conferma ordine', params);
    return { prova: true };
  }
  try {
    await loadScript(EMAILJS);
    return await window.emailjs.send(config.emailjs.serviceId, config.emailjs.templateId, params, { publicKey: config.emailjs.publicKey });
  } catch (err) {
    // EmailJS restituisce { status, text }: lo rendiamo leggibile
    const motivo = err && (err.text || err.message) ? (err.status ? err.status + ' · ' : '') + (err.text || err.message) : String(err);
    console.warn('[Intrecci] email di conferma non inviata:', motivo, err);
    throw errore('email', motivo);
  }
}

/* ---------- Header: contatore carrello e stato account ---------- */

export function initHeader() {
  const badges = document.querySelectorAll('[data-cart-count]');
  const update = () => {
    const n = carrello.count();
    badges.forEach(b => { b.textContent = n; b.hidden = n === 0; });
  };
  window.addEventListener('carrello', update);
  update();
  backend.onUser(u => {
    document.querySelectorAll('[data-account-link]').forEach(a => {
      a.setAttribute('aria-label', u ? 'Il mio account (' + u.email + ')' : 'Accedi o registrati');
      a.classList.toggle('is-logged', !!u);
    });
  });
  if (isDemo) {
    const bar = document.createElement('p');
    bar.className = 'demo-bar';
    bar.innerHTML = '<strong>Modalità prova</strong> · account e ordini restano solo in questo browser, nessuna email viene inviata.';
    document.body.prepend(bar);
  }
}

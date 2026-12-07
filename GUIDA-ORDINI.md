# Intrecci – come attivare gli ordini online

> **Stato (7 dicembre 2026): configurazione completata** sull'account intrecci.vf@gmail.com.
> Firebase: progetto `intrecci-negozio` (archivio ordini a Milano, `europe-west8`).
> reCAPTCHA: sito "Intrecci sito". EmailJS: servizio `service_intrecci`, modello `template_ordine`.
> I passaggi qui sotto restano come riferimento, nel caso tu debba rifarli.

Il negozio funziona già in **modalità prova**: in quella modalità account e ordini restano nel browser di chi prova e non parte nessuna email.
Per attivarlo davvero servono tre servizi gratuiti, senza carta di credito.
Ognuno ti dà dei codici da copiare nel file `assets/js/config.js`.

| Servizio | A cosa serve | Costo |
|---|---|---|
| **Firebase** (Google) | account, email di conferma account, archivio ordini | gratis (piano Spark) |
| **Google reCAPTCHA v2** | casella "Non sono un robot" | gratis |
| **EmailJS** | email di conferma ordine, inviata dal tuo Gmail | gratis fino a 200 email al mese |

Ci vogliono circa 20 minuti. Usa l'account Google di Intrecci (intrecci.vf@gmail.com).

---

## 1. Firebase: account e ordini

1. Vai su **console.firebase.google.com** → **Crea un progetto** → nome `intrecci` → puoi disattivare Google Analytics → **Crea**.
2. Nella pagina del progetto clicca l'icona **`</>`** (app web) → nome `sito` → **Registra app**.
   Copia i valori `apiKey`, `authDomain`, `projectId` e `appId` in `config.js`, dentro `firebase: { … }`.
3. Menu **Build → Authentication → Inizia**:
   - scheda **Metodo di accesso** → **Email/password** → Attiva → Salva;
   - scheda **Impostazioni → Domini autorizzati** → **Aggiungi dominio** → `intrecci.github.io`;
   - scheda **Modelli** → icona matita → **Lingua del modello: italiano**. Qui puoi anche personalizzare il testo dell'email di conferma account.
4. Menu **Build → Firestore Database → Crea database** → posizione **europe-west** (es. `eur3`) → **Avvia in modalità produzione**.
5. Scheda **Regole**: cancella tutto, incolla il contenuto di `firebase/firestore.rules` → **Pubblica**.

## 2. Google reCAPTCHA "Non sono un robot"

1. Vai su **google.com/recaptcha/admin/create**.
2. Etichetta `Intrecci` · Tipo **reCAPTCHA v2 → casella "Non sono un robot"**.
3. Domini: `intrecci.github.io` e `localhost` → **Invia**.
4. Ricevi due chiavi:
   - **Chiave del sito** → va in `config.js`, in `recaptchaSiteKey`;
   - **Chiave segreta** → NON va nel sito: la incolli solo in EmailJS (passo 3.5).

## 3. EmailJS: email di conferma ordine

1. Registrati su **emailjs.com** (piano Free).
2. **Email Services → Add New Service → Gmail** → collega intrecci.vf@gmail.com.
   Copia il **Service ID** in `config.js` → `emailjs.serviceId`.
3. **Email Templates → Create New Template**:
   - **Subject**: `Intrecci · Ordine {{numero_ordine}} ricevuto`
   - **Content**: passa alla modalità codice (`<>`) e incolla tutto il file `firebase/email-conferma-ordine.html`
   - **To Email**: `{{to_email}}`
   - **From Name**: `Intrecci`
   - **Reply To**: `{{reply_to}}`
   - **Bcc**: `intrecci.vf@gmail.com` (così ricevi una copia di ogni ordine)
   - **Save**, poi copia il **Template ID** in `config.js` → `emailjs.templateId`.
4. **Account → General**: copia la **Public Key** in `config.js` → `emailjs.publicKey`.
5. Nel modello appena creato apri la scheda **Settings**, attiva **reCAPTCHA V2 verification** e incolla la **chiave segreta** del passo 2.
   Così EmailJS invia l'email solo se il cliente ha superato il "Non sono un robot".
6. Nella scheda Settings attiva anche **Do not save private data**: i dati dei clienti non restano nello storico di EmailJS.
   (Il blocco degli invii a un solo dominio, in Account → Security, è disponibile solo nei piani a pagamento.)

## 4. Prezzi

Apri `assets/js/catalogo.js` e sostituisci i **prezzi di prova** (45 € e 35 €) con quelli veri.
Per nascondere un prodotto esaurito scrivi `disponibile: false`.

## 5. Pubblica

Carica su GitHub i file modificati (`assets/js/config.js` e `assets/js/catalogo.js`).
Dopo circa un minuto il negozio è attivo e la scritta "Modalità prova" sparisce.

---

## Gestire gli ordini

- **Arriva un ordine**: ricevi in copia (Bcc) l'email di conferma inviata al cliente.
- **Vedere tutti gli ordini**: Firebase → Firestore Database → raccolta `ordini`.
- **Aggiornare lo stato**: nel documento dell'ordine cambia il campo `stato` in `in_lavorazione`, `pagato`, `spedito` o `annullato`. Il cliente lo vede nella pagina "Il mio account".
- **Clienti registrati**: Firebase → Authentication → Utenti.

## Sicurezza

Le chiavi in `config.js` sono pubbliche per natura: servono al browser e possono stare su GitHub.
La protezione vera sta nelle regole di Firestore, nei domini autorizzati e nella chiave segreta di reCAPTCHA, che resta solo dentro EmailJS.
Il totale dell'ordine è calcolato nel browser del cliente: prima di confermare un ordine, controlla sempre che i prezzi corrispondano al catalogo.

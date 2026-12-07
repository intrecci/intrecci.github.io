/* ==========================================================================
   Impostazioni del negozio Intrecci
   Compila i valori seguendo GUIDA-ORDINI.md.
   Sono tutte chiavi PUBBLICHE: possono stare su GitHub senza rischi.
   Le chiavi SEGRETE (es. la "secret key" di reCAPTCHA) non vanno mai qui:
   si inseriscono solo nei pannelli di Firebase ed EmailJS.
   Finché firebase.apiKey è vuoto il sito funziona in "modalità prova".
   ========================================================================== */

export const config = {
  // Firebase → Impostazioni progetto → Le tue app → Configurazione SDK
  firebase: {
    apiKey: 'AIzaSyDF65eqxcAc6sdsnrz4EkJMuTCNWbgdCi8',
    authDomain: 'intrecci-negozio.firebaseapp.com',
    projectId: 'intrecci-negozio',
    appId: '1:565416464373:web:296a6d1d5669c876ad5abc'
  },

  // EmailJS → Account (Public Key), Email Services (Service ID), Email Templates (Template ID)
  emailjs: {
    publicKey: 'FzkM1joSbDKN_EBri',
    serviceId: 'service_intrecci',
    templateId: 'template_ordine'
  },

  // Google reCAPTCHA v2 "Non sono un robot" → chiave del SITO (non quella segreta)
  recaptchaSiteKey: '6LcWh0EuAAAAAA98PM-uvfTR6I8iWfD7oMbUE7GA',

  // Chi accede con questa email (confermata) vede la sezione admin.
  // Se la cambi, cambiala anche nelle regole di Firestore (firebase/firestore.rules).
  adminEmail: 'intrecci.vf@gmail.com',

  // Dati mostrati al cliente per il pagamento
  negozio: {
    email: 'intrecci.vf@gmail.com',
    instagram: 'https://www.instagram.com/intrecci.__/',
    paypal: 'veronicafantini.vf@gmail.com',
    iban: 'IT47 B053 8766 2700 0000 2634 157',
    intestatario: 'Veronica Fantini'
  }
};

export const isDemo = !config.firebase.apiKey;

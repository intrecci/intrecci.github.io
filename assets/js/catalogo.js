/* ==========================================================================
   Catalogo iniziale
   Dal momento in cui il negozio è collegato a Firebase, prodotti, prezzi e
   magazzino si gestiscono dalla sezione admin (admin.html).
   Questo elenco serve solo per:
   - importare le borse attuali in Firebase la prima volta (pulsante in admin);
   - la "modalità prova", quando Firebase non è configurato.
   ========================================================================== */

export const catalogoIniziale = [
  { id: 'zebra-pop-01', nome: 'Zebra Pop', numero: '//01', categoria: 'Pop bag', prezzo: 45,
    foto: 'assets/img/borsa-zebra-pop-01.jpg', descrizione: 'Tessuto zebrato bianco e nero con stelle rosse.' },
  { id: 'leo-pop-01', nome: 'Leo Pop', numero: '//01', categoria: 'Pop bag', prezzo: 45,
    foto: 'assets/img/borsa-leo-pop-01.jpg', descrizione: 'Tessuto leopardato con stelle rosse.' },
  { id: 'black-pop-01', nome: 'Black Pop', numero: '//01', categoria: 'Pop bag', prezzo: 45,
    foto: 'assets/img/borsa-black-pop-01.jpg', descrizione: 'Nera con stelle marroni.' },
  { id: 'zebra-pop-02', nome: 'Zebra Pop', numero: '//02', categoria: 'Pop bag', prezzo: 45,
    foto: 'assets/img/borsa-zebra-pop-02.jpg', descrizione: 'Tessuto zebrato con stelle rosse.' },
  { id: 'zebra-pop-03', nome: 'Zebra Pop', numero: '//03', categoria: 'Pop bag', prezzo: 45,
    foto: 'assets/img/borsa-zebra-pop-03.jpg', descrizione: 'Tessuto zebrato con stelle blu.' },
  { id: 'leo-pop-02', nome: 'Leo Pop', numero: '//02', categoria: 'Pop bag', prezzo: 45,
    foto: 'assets/img/borsa-leo-pop-02.jpg', descrizione: 'Tessuto leopardato con stelle fucsia.' },
  { id: 'clutch-leo', nome: 'Leather clutch Leo', numero: '', categoria: 'Leather clutch', prezzo: 35,
    foto: 'assets/img/leather-clutch-leo.jpg', descrizione: 'Pochette con stampa animalier.' },
  { id: 'clutch-brown', nome: 'Leather clutch brown', numero: '', categoria: 'Leather clutch', prezzo: 35,
    foto: 'assets/img/leather-clutch-brown.jpg', descrizione: 'Pochette color marrone.' },
  { id: 'clutch-bordeaux', nome: 'Leather clutch Bordeaux', numero: '', categoria: 'Leather clutch', prezzo: 35,
    foto: 'assets/img/leather-clutch-bordeaux.jpg', descrizione: 'Pochette color vinaccia.' },
  { id: 'clutch-black', nome: 'Leather clutch Black', numero: '', categoria: 'Leather clutch', prezzo: 35,
    foto: 'assets/img/leather-clutch-black.jpg', descrizione: 'Pochette nera.' },
  { id: 'clutch-midnight-blue', nome: 'Leather clutch Midnight Blue', numero: '', categoria: 'Leather clutch', prezzo: 35,
    foto: 'assets/img/leather-clutch-midnight-blue.jpg', descrizione: 'Pochette color blu notte.' }
].map((p, i) => ({ ...p, scorta: 1, attivo: true, posizione: i }));

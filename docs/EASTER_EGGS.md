# ECHOBORN — Easter egg (Fase 7)

Sei easter egg originali, legati al mondo di ECHOBORN. Nessuno imita personaggi, giochi o elementi protetti: le melodie sono originali (il motivo dell'Eco è stato scritto per questo gioco nella Fase 6) e i riferimenti alla produzione sono autoironici e senza dati personali.

Ognuno produce un evento reale nel gioco, con suono e animazione.

**Indizi senza audio**: ogni indizio ha un equivalente visivo (tacche, colori, simboli, animazioni), così nessun easter egg richiede di sentire.

## 1. The Unfinished Corner (*The Developer's Room*)
- **Dove**: Whispering Grove, a est del santuario dello Specchio.
- **Indizi, in ordine di scoperta**:
  1. un sentiero sterrato che finisce nel nulla, con un cartello: «Questo sentiero era previsto. Poi qualcuno ha avuto un'idea migliore e si è dimenticato di dirlo alla foresta»;
  2. in fondo al sentiero un pezzo di foresta ha una griglia di costruzione visibile, come se non fosse stato finito;
  3. la regola, nota dalla Grove, che il Balzo attraversa ciò che non è "pieno".
- **Soluzione**: Balzo attraverso i due tile di foresta incompiuta.
- **Cosa c'è**: una stanza con il pavimento di legno nascosta sotto la chioma, che svanisce solo quando ci si entra. Contiene:
  - una lavagna di appunti («8 echi × 7 = 56 fusioni?!», «L'ordine conta», «Ricordati di dormire», cancellato);
  - una scrivania con lo schizzo «idea n. 1» della protagonista;
  - un barattolo di «bug» pieno di lucciole;
  - un calendario con sette fasi spuntate e un «?»;
  - un cristallo che recita *"Even worlds made of memories begin as a single idea."* e «Fatto con cura da una piccola squadra di umani e da un Risonatore molto paziente»;
  - un regalo con la sciarpa esclusiva **Sketch**.
- **Difficoltà**: è l'easter egg più difficile. Nell'Archivio l'indizio graduale compare solo dopo 6 segreti trovati.
- **Test**: logico (ingresso, regalo una volta sola), raggiungibilità (solo con il Balzo), screenshot.

## 2. The Dancing Mushrooms
- **Dove**: radura a sud del prato della Grove.
- **Indizio**: un ceppo inciso con cinque tacche dalla più corta alla più lunga e la scritta di un bambino: «svegliali con gentilezza, il più piccolo per primo». I cinque funghi hanno altezze diverse e ben distinguibili.
- **Soluzione**: Impulso su ogni fungo, dal più basso al più alto. I funghi stanno a 5 tile l'uno dall'altro, così un Impulso ne sveglia uno solo. Un errore li fa richiudere, senza penalità.
- **Evento**: i funghi ballano sincronizzati (schiacciamento e oscillazione) su un motivetto pentatonico originale, con lucciole; Ilo mostra una nota musicale. Il ballo si può ripetere.
- **Ricompensa**: 15 Schegge (una volta sola).
- **Test**: logico, Playwright con fixture (eventi d'Impulso), screenshot della danza.

## 3. The Impossible Reflection
- **Dove**: il giardino nascosto della Crossing, oltre la porta di radici che si apre con la Spina.
- **Evento**: guardando nello specchio, Ilo vede per qualche secondo una propria versione con dettagli diversi:
  - la sciarpa sbiadita da dodici anni di intemperie;
  - una luce viola al petto, come quella dell'Osservatore;
  - soprattutto, il riflesso alza la mano un attimo prima di lei. Ilo reagisce con un «?».
- **Tono**: nessuno spavento gratuito; è un indizio sulla teoria della Story Bible (l'Osservatore è un'altra possibilità di Ilo), mai spiegato.
- **Ricompensa**: passo della catena *The One Who Watches*.
- **Test**: logico. La resa della scena va verificata a vista (vedi [PHASE7_REPORT.md](PHASE7_REPORT.md), sezione Test).

## 4. The Sleeping Guardian
- **Dove**: dietro il muretto di roccia a sud del Bosco delle Radici (l'arena del Rootbound). È visibile ma non raggiungibile.
- **Indizi**: si sente russare avvicinandosi, e il suono è posizionale. Equivalente visivo: dei "zZ" che salgono dalla creatura. Davanti al muretto ci sono tre oggetti che fanno rumore: un campanello, una campanula, un mucchio di ghiande.
- **Soluzione**: usare tutti e tre. Dopo il primo il russare si ferma un attimo, dopo il secondo la creatura brontola, al terzo si sveglia.
- **Evento**:
  1. apre gli occhi e si guarda intorno;
  2. starnutisce una nuvola di foglie verso Ilo, con tremolio della camera;
  3. torna a dormire.

  Si può ripetere.
- **Ricompensa**: sciarpa **Mossback**, la prima volta.
- **Test**: Playwright con fixture, screenshot.

## 5. The Wrong Memory
- **Dove**: un cristallo di memoria accanto all'Archivio del Rifugio.
- **Evento**: *The Grand Council*. Tre custodi in un consiglio solennissimo («Un solo argomento: il futuro di Velmara»). Poi compare un fantasma di **Pip**, che dodici anni fa non era ancora nato:
  - Ilo mostra un «?»;
  - Pip: «C'è la torta?»;
  - un custode: «…Chi ha fatto entrare il bambino?»;
  - Pip: «Ci sono in tutti. Non dirlo a nessuno.»;
  - un *pop*, e il ricordo si chiude.
- **Tono**: comico ma coerente: un Risonatore riempie i vuoti con ciò che conosce, e Pip è Pip.
- **Ricompensa**: voce nell'Archivio; la memoria resta nel Diario e si può rivedere.
- **Test**: logico (anche il completamento dopo una pagina chiusa a metà).

## 6. The Secret Melody
- **Dove**: quattro cristalli cantanti in tre luoghi (due nella Grove, due nella Crossing), più un organo muto e il suo spartito nel Rifugio, accanto al pozzo.
- **Indizi**:
  - ogni cristallo canta una nota del **motivo dell'Eco** (La, Re, Mi, Fa);
  - ogni cristallo mostra quanto canta alto: 1-4 tacche e un colore;
  - suonandolo, salgono delle tacche luminose;
  - i quattro tasti dell'organo hanno gli stessi colori e tacche;
  - lo spartito di pietra mostra sei segni: 1, 2, 3, 4, 3, 2.

  Chi sente riconosce il tema principale del gioco; chi non sente lo legge.
- **Soluzione**: suonare 1-2-3-4-3-2 sull'organo. Un errore ricomincia la sequenza, senza penalità.
- **Evento**: il Cuore canta il motivo con i suoi accordi, cade una pioggia di luce viola e gli abitanti si voltano verso il Cuore; Pip: «L'avevo DETTO a tutti che sapeva cantare!».
- **Ricompense**:
  - un anello di luce resta attorno al Cuore (cambiamento persistente);
  - 25 Schegge.
- **Test**: logico (la sequenza è proprio il motivo dell'Eco, ascendente e discendente).

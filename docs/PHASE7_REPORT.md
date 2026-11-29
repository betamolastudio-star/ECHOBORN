# ECHOBORN — Report della Fase 7: *Secrets of the Fracture*

Date: 2026-11-28 / 29. Branch `phase-7`, partito dal tag `phase-6-done`. Nessun push, nessuna pubblicazione.

**Legenda**:
- ✅ **implementato e verificato** nel gioco;
- 🟡 **parziale o bozza**: funziona, ma con un limite dichiarato;
- 📄 **progettato, non costruito**;
- ⛔ **non fatto**.

Nessun risultato di playtest, durata o opinione è stato inventato.

Documenti della fase:
- [WORLD_SECRETS.md](WORLD_SECRETS.md): ogni segreto con posizione, condizione, indizio, soluzione, ricompensa, stato di implementazione e di test;
- [EASTER_EGGS.md](EASTER_EGGS.md);
- [LOST_RELICS.md](LOST_RELICS.md);
- [CINEMATIC_EXPANSION.md](CINEMATIC_EXPANSION.md): regia, trigger, durate di progetto e misurate.

Aggiornati: [STORY_BIBLE.md](STORY_BIBLE.md), [QA.md](QA.md), [CRAZYGAMES.md](CRAZYGAMES.md), [PLAYTEST_RESULTS.md](PLAYTEST_RESULTS.md), [README](../README.md).

---

## 1. Stato iniziale (analisi prima di modificare)
- **Codice**: `git status` pulito sul tag `phase-6-done` (`f049f94`); 122/122 test logici; typecheck pulito; build di produzione riuscita (JS 1.653,9 KB). Checkpoint: branch `phase-7`.
- **Fase 6, verificata nel codice e non solo nel report**:
  - Director dichiarativo;
  - 6 Echo Memories;
  - Diario;
  - prologo in un chunk separato;
  - salvataggio v4 con migrazione;
  - dialoghi con ritratti;
  - finale con scelta.
- **Mappe**: lette ed esportate in ASCII con le coordinate (`tools/mapdump.ts`). Spazi inutilizzati trovati:
  - grandi blocchi di foresta nella Grove (nord-ovest, sud-centro, est);
  - vuoto libero ai lati della piazza d'arrivo della Crossing;
  - angoli dell'anello forestale del Rifugio.
- **Collisioni**: tile con flag (`F_WALK`, `F_SHOT`, `F_BLINK`, `F_WATER`) più prop solidi a scatola.
- **Agganci per gli Echi**: `onHit` con tag (`fire`, `push`, `blade`, `blink`, `ghost`, `thorn`), `onAnchor`, `onRecall`. Orbita non aveva aggancio sui prop: l'ho aggiunto nei prop nuovi.
- **Strumenti realmente usati**:
  - Playwright, con il Chrome di sistema e rendering software;
  - la skill **code-review**, livello high, su `phase-6-done..HEAD`;
  - un agente web-fetch per rileggere la documentazione CrazyGames.
- **Strumenti non usati**: le skill *feature-dev* e *frontend-design*. La UI nuova segue lo stile esistente del gioco.

## 2. Filosofia applicata
- **Dettagli intenzionali, non riempitivo**: le decorazioni sono composizioni.
  - Nella Grove: una tenda strappata con impronte e falò spento; funghi luminosi lungo i sentieri; un albero gigante cavo sopra il punto del risveglio.
  - Nella Crossing: una tavola apparecchiata con sedie e piatti fermi nel secondo della Frattura; orologi che segnano ore diverse.
  - Molti oggetti raccontano soltanto, senza ricompensa. Esempi: i quaderni di Ilse, le lettere all'Archivio, il tè ancora caldo per chi torna.
- **Tre livelli di segreti**, come nel brief:
  - 1: piccole scoperte che insegnano che esplorare paga;
  - 2: osservazione o un Eco usato in modo creativo;
  - 3: informazioni da collegare tra aree.
- **Ogni segreto ha un indizio visibile**. Due esempi: una cavità che si intravede dietro le radici secche; l'unica striscia d'acqua che luccica di viola.
  - Quando l'indizio è un suono, ha un equivalente visivo: tacche, colori, "zZ", luci.
  - Le stanze davvero nascoste (il laboratorio, la Camera Dimenticata) stanno sotto una chioma che si dissolve solo entrando, ma il loro accesso ha sempre un indizio.
- **Ritorni voluti**: alcuni segreti della Grove richiedono Echi della Crossing (Ancora per lo Stagno Silenzioso). Altri si capiscono solo dopo una memoria (l'armatura dopo il ponte). Così tornare nelle aree già viste ha un senso.
- **Nessun puzzle a tentativi**: gli errori azzerano la sequenza senza penalità, e la soluzione si deduce da un dettaglio del luogo.

## 3. Sistema tecnico dei segreti ✅
Data-driven e senza Phaser: le regole si testano in Node sulla mappa vera.

| Pezzo | File | Ruolo |
|---|---|---|
| Dati | `src/secrets/data.ts` | 22 segreti (id stabile, area, categoria, livello, nota, indizio graduale, Echi richiesti), 13 reliquie, 3 catene |
| Layout | `src/secrets/layout.ts` | Posizioni, condizioni (funzioni del solo salvataggio), decorazioni e micro-eventi per area |
| Piazzamento | `src/secrets/place.ts` | Idempotente: all'ingresso nell'area e dopo ogni cambiamento aggiunge solo ciò che manca |
| Prop generici | `src/sim/secrets.ts` | `Curio` (oggetto da guardare o usare), `RelicProp`, `Tripwire`, `EchoTarget` (reagisce a fuoco, spinta, lama, Balzo, Ancora, Richiamo, Orbita, doppio), `SecretWall`, `Solid`, `MicroTrigger`, più quattro speciali: `Wisp`, `ReflectBridge`, `GhostSpan`, `Sleeper` |
| Motore | `src/secrets/engine.ts` | Riceve "qualcosa è stato toccato", scrive il salvataggio una volta sola, cambia il mondo, restituisce azioni di presentazione (testi, reliquie, memorie, scene, Schegge, sciarpe, note) |
| Stato | `src/secrets/state.ts` | `save.world = { secrets, relics, flags, visits }`, con ogni scrittura idempotente |
| Presentazione | `src/render/SecretsView.ts`, `src/scenes/stage.ts`, `src/ui/SecretsUI.ts` | Decorazioni animate con culling, viste dei prop, micro-eventi, effetti di scena, Collezione |

Riuso dei sistemi esistenti:
- **Dialoghi**: diari e iscrizioni usano la finestra di dialogo.
- **Cinematiche**: tutte passano per il Director.
- **Memorie**: le Echo Memories nuove sono `MemoryDef` della Fase 6.
- **Ricompense**: `claim` per le Schegge e gli sblocchi del Cuore per le sciarpe (nuovo flag `secret`, mai in vendita).
- **Salvataggio**: versionato.
- **Audio, eventi, telemetria**: le tappe nuove sono `firstSecret`, `firstRelic`, `firstEgg`, `ninthEcho`, `firstReplay`.

## 4. Whispering Grove ✅
- **Vita della foresta**:
  - lucciole e foglie (Fase 5);
  - **farfalle** colorate;
  - **funghi luminosi** pulsanti;
  - radici intrecciate, pietre di antiche strutture, una roccia incisa, una pietra con quattrocentododici tacche;
  - **micro-eventi**: uccelli che si alzano quando passi, un coniglio che scappa in un cespuglio, foglie luminose che cadono dal grande albero, un cristallo che ronza, un cervo in lontananza;
  - erba che si piega al passaggio (Fase 5) e il nuovo stagno.
- **Segreti**: le Radici Secche, l'Albero Cavo, il Fuoco Fatuo (tre punti di partenza deterministici), il Campo Dimenticato, le Tre Pietre (con l'indizio 1 del Nono Eco) e lo Stagno Silenzioso.
- **Easter egg**: i Funghi Danzanti, il Guardiano Addormentato, l'Angolo Incompiuto.

Dettagli in [WORLD_SECRETS.md](WORLD_SECRETS.md).

## 5. Shattered Crossing ✅
- **Una città spezzata nel tempo**:
  - frammenti sospesi (Fase 4);
  - 5 orologi fermi su ore diverse che "scattano" senza andare avanti, più un grande orologio fermo a un minuto dalle nove;
  - una statua rotta, una porta murata con luce viola, una finestra viola;
  - segni di bruciature di antiche battaglie, un disegno a gesso;
  - una porta che si apre e si richiude da sola, una pozzanghera in cui passano per un attimo due figure del passato, una lanterna che si accende da sola, una pietra che si solleva e ricade;
  - la tavola apparecchiata.
- **Segreti**: l'Orologio che Non Si Muove (con l'indizio 2), la Cena Sospesa, il Ponte Spezzato (con belvedere e panoramica), l'Armatura Vuota, le Quattro Lampade, i Fuochi del Campanaro.
- **Easter egg**: il Riflesso Impossibile.

## 6. Hollow Refuge ✅
- **Routine**: tutti si fermano e si girano se ci si avvicina.
  - Lyra va a osservare il suo cristallo e torna.
  - Orren lavora a un dispositivo, con scintille.
  - Wren va avanti e indietro tra il tavolo e la bacheca delle mappe.
  - Ilse va dall'Archivio alla panchina.
  - Un gatto attraversa la piazza, una lanterna viene accesa (con la battuta di Oda), Pip commenta ciò che hai trovato.
- **Oggetti interattivi** (14), quasi tutti senza ricompensa: libri, bacheca, tè, attrezzi, lettere, foto, statuine, cristallo, dispositivo (un carillon), dipinto, alberello, la scrivania di Orren, la casa vuota, lo spartito.
- **Segreti**: il Cassetto Chiuso di Orren, la Casa Vuota (8 oggetti, uno per memoria, e alla fine l'indizio 3), l'Isolotto.
- **Easter egg**: il Ricordo Sbagliato, la Melodia Segreta.

## 7. Easter egg ✅
Sei, originali, ciascuno con un evento reale. Vedi [EASTER_EGGS.md](EASTER_EGGS.md).

## 8. Il Nono Eco ✅
- **I tre indizi**:
  1. Grove: la stella a otto punte con il contorno vuoto della nona.
  2. Crossing: lo spartito del Coro con il nono pentagramma raschiato via.
  3. Rifugio: la memoria nascosta della cantante, che appare quando la casa è piena: «Un nono permetterebbe al mondo di tenere entrambi i futuri. Per questo l'hanno cancellato.»
- **Il Sigillo dei Nove** è visibile da subito al bordo est della foresta del Rifugio. Ha 6 incavi accesi più uno per indizio, e il motivo dell'Eco si sente sempre più nitido avvicinandosi, con luci viola visibili.
- **Con il terzo indizio** si apre con una scena breve e porta alla **Camera Dimenticata**: pavimento di ardesia con venature viola, stelle, un Risonatore antico con nove incavi, uno vuoto. La camera è nascosta sotto la foresta fino a quando ci si entra.
- **La visione** (C6) mostra un mondo senza Frattura, poi si spezza: *"The ninth was never lost. It was never allowed to exist."*
- **Ricompense**: la reliquia unica *The Ninth Chord*, una voce speciale nell'Archivio, la sciarpa *Ninth*.
- **Nessun nono slot**: nessun potere nuovo, le 56 fusioni non cambiano. Il mistero resta aperto nella Story Bible.

## 9. Cinematiche ✅
Le 7 richieste:
- C1 *The Memory of Rain*;
- C2 *The Last Dinner*;
- C3 *The Watcher Returns*;
- C4 *Orren's Regret*;
- C5 *The Archivist's Warning*;
- C6 *The Ninth Echo*;
- C7 *A World Remembered*.

Più 7 scene brevi di easter egg e segreti. Tutte sono in-engine, con regia: movimenti di camera, zoom moderato, cambi d'inquadratura, attori animati, luci, pioggia sospesa, la gradazione dorata, la frattura dello schermo, finestre di memoria, Echi in orbita, sottotitoli. Saltabili, rivedibili dall'Archivio, mai durante un combattimento.

Durate, inquadrature e verifiche in [CINEMATIC_EXPANSION.md](CINEMATIC_EXPANSION.md).

## 10. Micro-eventi ✅
14, attivati entrando in una zona, con probabilità e tempo di ricarica tratti dal generatore casuale con seed dell'area: una sessione è riproducibile.
- **Grove**: uccelli, coniglio, foglie luminose, cristallo che ronza, cervo lontano.
- **Crossing**: orologio che batte, porta che si apre da sola, pietra che fluttua, pozzanghera con un riflesso del passato, lanterna che si accende da sola.
- **Rifugio**: il gatto, Pip, la lanterna di Oda, il Cuore che pulsa.

**Nessun segreto dipende da un micro-evento o da un evento raro.** Il Fuoco Fatuo, che cambia posto, sceglie tra tre punti in modo deterministico in base al numero di visite.

## 11. Lost Relics e Archivio ✅
12 reliquie più il manufatto unico. Ognuna ha nome, sprite, descrizione, luogo, storia, collegamento e stato persistente.

La **Collezione** è nel Memory Archive (schede *Lost Relics*, *Secrets*, *Replays*) e nel Diario (pulsante *Collection*). Mostra:
- le reliquie raccolte e mancanti, con indizi graduali che compaiono man mano;
- i segreti per area, con indizi graduali;
- le catene dei misteri, i cui passi si rivelano quando la catena è iniziata;
- tutte le scene e le memorie già viste, da rivedere.

Vedi [LOST_RELICS.md](LOST_RELICS.md).

## 12. Segreti nella musica 🟡
**Fatto**:
- la **Melodia Segreta**: il motivo dell'Eco su quattro cristalli in tre luoghi e un organo, ogni nota con tacche e colore;
- il Sigillo dei Nove canta il motivo **più forte e nitido a mano a mano che ci si avvicina**, con luci visibili;
- la memoria della cantante contiene una **variazione del tema** che sale al La alto;
- i funghi danzano su un motivetto originale;
- il russare del guardiano è posizionale, con "zZ" visibili.

**Non fatto ⛔**: «un cristallo che suona diverso in presenza di una determinata abilità».

Tutto è sintetizzato in WebAudio: sono **bozze**, come nella Fase 6. Nessun brano protetto.

## 13. Cambiamenti persistenti del mondo ✅
Tutti dipendono da flag salvati e si ricostruiscono identici al caricamento (verificato con test).
- **Grove**:
  - la lanterna dell'Albero Cavo resta accesa;
  - i fiori della radura restano aperti;
  - il ponte dello Stagno Silenzioso resta (la pietra sulla riva riceve una riga nuova «nella tua calligrafia»).
- **Crossing**: il grande orologio riparte e segna le nove; la statua tiene la mano aperta; bracieri e lampade restano accesi.
- **Rifugio**:
  - la casa si riempie di oggetti;
  - un alberello compare dopo l'Albero Cavo e regge una lanterna dopo *Keep It Lit*;
  - il dipinto del ponte riceve la figura della Capitana dopo la memoria del ponte;
  - un anello di luce resta attorno al Cuore dopo la Melodia;
  - Pip dice cose diverse secondo ciò che hai trovato;
  - il Sigillo si accende un incavo alla volta.

**Non fatto ⛔**: «dopo un boss alcune anomalie si attenuano».

## 14. Level design e accessibilità ✅
- **Percorso principale intatto**: nessuno spazio nuovo tocca i sentieri della campagna.
- **Nessuna scorciatoia**: i luoghi nascosti non si raggiungono prima della soluzione. Un test visita la mappa in ampiezza e lo verifica per ogni area.
- **Ricompense raggiungibili**: ogni oggetto e ogni reliquia stanno su terreno raggiungibile a puzzle risolto (altro test).
- **Nessun softlock**:
  - le sequenze sbagliate si azzerano;
  - le scene rimandate o interrotte si possono riavviare;
  - le memorie interrotte completano comunque il loro segreto al caricamento successivo;
  - le catene d'Ancora attraversano gli oggetti che non la accettano.
- **Mobile**: ogni interazione usa il pulsante "interagisci" già esistente e gli enigmi a sequenza si fanno un tocco alla volta. La Collezione è verificata a 800×450.

## 15. Performance ✅ (in questo ambiente)
Stessa macchina, stesso Chrome con rendering software, stessi punti, build di produzione della Fase 6 e della Fase 7 servite insieme (`tools/perf-compare.mjs`):

| Punto | Fase 6: FPS / oggetti visibili | Fase 7: FPS / oggetti visibili |
|---|---|---|
| Grove, radura del risveglio | 11,3 / 535 | 11,6 / 675 |
| Grove, prato | 11,5 / 536 | 11,3 / 675 |
| Crossing, piazza d'arrivo | 12,6 / 99 | 12,7 / 125 |
| Rifugio, piazza | 11,5 / 814 | 11,1 / 822 |

- **Frame rate invariato** entro il rumore di misura.
- **Culling**: decorazioni e viste dei nuovi oggetti lontane dalla camera vengono nascoste e non animate. Questo ha portato gli oggetti visibili da 730 a 675 nella Grove e da 169 a 125 nella Crossing.
- **Particelle e transitori**: pioggia, farfalle e micro-eventi usano il tetto di transitori già esistente; la pioggia è uno strato di 90 immagini sullo schermo.
- **Peso**: bundle principale da 1.653,9 KB (470,9 KB gzip) a **1.839,5 KB (529,6 KB gzip)**, cioè **+186 KB**. Contiene il foglio di sprite nuovo generato in codice, 359 righe di testo in due lingue, il motore e la vista. Le cinematiche non pesano: sono dati.
- **Non misurato su hardware reale**: qui il rendering software dà 5-12 FPS secondo il carico della macchina.

## 16. CrazyGames ✅
Documentazione ufficiale riletta il 2026-11-28 (sezione Fase 7 di [CRAZYGAMES.md](CRAZYGAMES.md)).
- Il caricamento iniziale e il primo minuto sono invariati.
- Nessuna cinematica facoltativa interrompe un combattimento.
- Niente pubblicità nel Basic Launch.
- `happytime` non viene chiamato per oggetti e segreti, come indica la documentazione.
- Salvataggio v5 piccolo.
- Il peso iniziale è molto sotto i 20 MB richiesti per la home mobile.

## 17. Test
**Test logici: 144/144** (`npm test`; erano 122). Nuovi: 22 test in `tests/secrets.test.ts`, che coprono:
- migrazione v4 → v5 e dati ostili;
- integrità dei dati;
- raggiungibilità di ogni oggetto a puzzle risolto, e irraggiungibilità dei luoghi nascosti prima (con e senza Balzo);
- un percorso completo dall'indizio alla ricompensa per l'Albero Cavo, le Tre Pietre, lo Stagno, i Funghi, il Fuoco Fatuo, l'Orologio, il Ponte, i Bracieri, le Lampade, l'Armatura, il Nono Eco (tre aree), la Melodia, il Cassetto, le Radici, il Campo, il Riflesso, l'Isolotto, il Laboratorio e il Ricordo Sbagliato;
- le catene;
- le regressioni della revisione del codice;
- il determinismo delle decorazioni.

**Playwright sulla build di produzione**:
- **Fase 7** (`tools/e2e-secrets.mjs`): **12/12** sulla build definitiva, 0 errori di console. Comprende il passaggio d'area a piedi. Uno scenario (la pioggia) è stato rilanciato dopo aver reso robusto il test: a 5-6 FPS camminava troppo poco per entrare nella zona.
  - L'Albero Cavo è giocato con **input reali**: entrare dalla fessura, leggere il diario, mirare la Brace col mouse sulla lanterna, la memoria, prendere la reliquia, ricaricare la pagina.
  - Le 7 cinematiche: avvio, fine o skip, camera, zoom e input ripristinati.
  - Il Nono Eco dagli indizi alla ricompensa, senza ripetizione al ricaricamento.
  - La replica dall'Archivio, con il salvataggio invariato.
  - Gli easter egg con fixture.
  - La Collezione in italiano a 800×450.
- **Regressione Fase 6** (`tools/e2e-story.mjs`): **11/11**. Uno scenario è stato aggiornato: dopo la nuova cinematica C5 bisogna camminare fino all'arena.
- **Regressione Fase 5** (`tools/e2e-p5.mjs`): risultati diversi secondo il carico della macchina.
  - Con la macchina più veloce: 10/12. I due fallimenti erano un **bug reale della Fase 7**, ora corretto (sezione 18).
  - Con la macchina più lenta (5-6 FPS): 8/12.
  - Nelle stesse condizioni la **build della Fase 6** passa 7/12, fallendo gli stessi scenari: morte e respawn, seconda possibilità, risultati, "Set out again". I tempi di attesa dei test non bastano a quel frame rate. **Non è una regressione, ma oggi questi 4 scenari non risultano verificati in nessuna delle due build.** *Aggiornamento (sezione 23)*: con attese basate sulle condizioni la suite passa **12/12**.

**Verifiche visive**, controllate a vista e non solo generate:
- circa 30 screenshot di tutti i luoghi nuovi (`tools/secretshot.mjs`);
- fotogrammi in sequenza delle cinematiche (`tools/filmstrip.mjs`);
- la Collezione e il Diario in italiano.

Correzioni nate da queste verifiche: sezione 18.

## 18. Bug trovati e corretti
| # | Problema | Come è emerso | Correzione |
|---|---|---|---|
| 1 | **Ogni passaggio d'area poteva bloccare il gioco**: la pulizia della scena azzerava lo zoom di una camera già distrutta e l'eccezione fermava il riavvio | Playwright (regressione Fase 5, errore `setZoom`) | Pulizia protetta; salvataggio prima e passi isolati; test nuovo del passaggio a piedi |
| 2 | Il sentiero del Fuoco Fatuo aveva un passo solo in diagonale (impraticabile) | Test di raggiungibilità | Sentiero ridisegnato |
| 3 | La camera dell'Albero Cavo toccava un'apertura del sentiero principale (non era segreta) | Esportazione ASCII della mappa | Camera spostata |
| 4 | Il sentiero delle Tre Pietre era collegato solo in diagonale | Esportazione ASCII | Allargato |
| 5 | Gli alberi generati casualmente coprivano 4 funghi su 5 (enigma illeggibile) | Screenshot | Niente alberi casuali nelle radure dei segreti |
| 6 | La Camera Dimenticata e il laboratorio erano visibili dall'esterno | Screenshot | Coperture di chioma che svaniscono solo entrando, senza bordo, con la stessa trama della foresta |
| 7 | Gli incavi del Sigillo non venivano disegnati | Screenshot | Disegnati, con le luci |
| 8 | Lancette del grande orologio 10 px fuori dal quadrante | Screenshot | Allineate |
| 9 | Aprendo il Sigillo durante la visita, la copertura del passaggio restava e copriva metà camera | Fotogramma Playwright | Le decorazioni si aggiornano dopo l'apertura |
| 10 | La zona del belvedere non copriva il lato sinistro del ponte fantasma | Playwright | Zona estesa a tutta l'isola |
| 11 | Le finestre di *A World Remembered*: titolo sopra l'immagine, foresta come riquadro scuro | Filmstrip | Didascalia in sottotitolo; chiome dipinte nel ritaglio |
| 12 | Gli Echi in orbita coprivano quasi del tutto Ilo | Filmstrip | Più piccoli, orbita più larga |
| 13 | Se una scena partiva durante l'invulnerabilità, Ilo restava semitrasparente per tutta la scena | Filmstrip | Il lampeggio si ferma quando la simulazione è ferma |
| 14 | Una lanterna sporgeva sopra la chioma del grande albero | Screenshot | Spostata |
| 15-21 | **Revisione del codice** (skill code-review, livello high): (a) flag salvati prima della fine della scena: segreto perdibile se la scena non finiva; (b) musica dell'area non ripristinata dopo alcune scene; (c) le catene d'Ancora si fermavano su oggetti che non la accettano; (d) notifiche sovrapposte; (e) cache delle finestre di memoria; (f) stati visivi non ripristinati al caricamento; (g) abitanti che saltavano una tappa | Revisione | Tutte corrette, ognuna con un test di regressione dove possibile |
| 22 | Nella Cena la famiglia si leggeva male (fantasmi viola su tinta viola) | Filmstrip | Fantasmi in tinta calda, un ricordo di casa |
| 23 | Nel Ricordo Sbagliato Ilo copriva il fantasma di Pip | Filmstrip | Figure della memoria spostate sopra il cristallo |
| 24 | La testa del riflesso sporgeva dalla cornice dello specchio | Filmstrip | Riflesso ridimensionato dentro il vetro |
| 25 | Nel mondo che non si è rotto restavano visibili un cristallo di memoria e i ricordi di oggi | Filmstrip | Nascosti durante la visione, come gli abitanti di oggi |

## 19. Validazione dell'esplorazione
**Nessun playtest umano eseguito.** Il protocollo è pronto in [PLAYTEST_RESULTS.md](PLAYTEST_RESULTS.md), sezione *Esplorazione e segreti*. Misura:
- quanti segreti si trovano da soli e quali indizi si capiscono;
- quali enigmi frustrano, con soglie concrete;
- il tempo fuori dal sentiero principale;
- i ritorni nelle aree precedenti;
- le cinematiche guardate o saltate;
- l'interesse per il Nono Eco;
- cosa si ricorda a 24 ore.

Il tempo speso a cercare qualcosa di introvabile non conta come coinvolgimento.

## 20. Obiettivi di produzione: richiesti e realizzati
| Obiettivo del brief | Richiesto | Realizzato |
|---|---|---|
| Segreti ambientali | 20–25 | ✅ **20** dopo la seconda ondata (sezione 23): 20 segreti ambientali + 6 easter egg + 1 mistero = **27** scoperte. Alla prima consegna erano 15 |
| Oggetti nascosti collezionabili | 8–12 | ✅ 12 Lost Relics + 1 manufatto unico |
| Easter egg originali | 6–8 | ✅ 6 |
| Nuove cinematiche | 5–7 | ✅ 7, più 7 scene brevi |
| Micro-eventi | 10–15 | ✅ 14 |
| Catene di misteri tra aree | 3 | ✅ 3 |
| Stanze segrete importanti | almeno 2 | ✅ 7 (camera dell'Albero Cavo, grotta dello stagno, cella delle pietre, laboratorio, stanza dell'orologio, alcova del campanaro, Camera Dimenticata) |
| Mistero molto difficile | 1 | ✅ Il Nono Eco |
| Echo Memories nuove | — | 8 (totale 14) |

## 21. Build giocabile
- `npm run build` produce `dist/`, verificata servendola con `vite preview` e giocandola con Playwright.
- `npm run preview` per giocarla in locale.
- Pacchetto di upload **rigenerato dopo la seconda ondata**: `release/ECHOBORN-CrazyGames.zip`, 570.319 byte (circa 557 KB), 8 file, 1,94 MB estratti, `index.html` alla radice, nessun percorso assoluto. `tools/release.mjs` ha servito la build estratta come sito statico: avvio senza errori e senza richieste fallite (screenshot `release/smoke-extracted-build.png`).

## 22. Problemi aperti e non fatto (dichiarati)
> **Aggiornamento (seconda ondata, sezione 23)**: i punti 2, 3, 4, 5 e 9 sono chiusi. Restano aperti gli altri.

1. **Nessun playtest umano**: non si sa ancora se i segreti si trovano, se gli indizi si capiscono, se il laboratorio è "estremamente difficile" o solo invisibile.
2. **Segreti ambientali sotto l'obiettivo**: 15 contro 20–25 (sezione 20).
3. **Regressione Fase 5**: 4 scenari non verificati in questo momento in nessuna delle due build (sezione 17).
4. **Non fatto ⛔**:
   - «un cristallo che suona diverso in presenza di un'abilità»;
   - «dopo un boss alcune anomalie si attenuano»;
   - reazioni a **fusioni specifiche**: gli oggetti reagiscono ai tag degli Echi, quindi anche alle fusioni che li portano (per esempio una fusione di Brace accende le lanterne), ma nessuno richiede una fusione precisa.
5. **La visione del Nono Eco** trasforma il Rifugio; non ricostruisce altre aree.
6. **Musica in bozza** e **nessuna misura su hardware reale** (né Safari/iOS, né anteprima del portale), come nelle fasi precedenti.
7. **Peso**: +186 KB di JS. È accettabile per CrazyGames, ma è la crescita più grande dalla Fase 4.
8. **Materiali dello store** (copertine, video): non mostrano né la storia né i segreti; vanno rigirati prima della pubblicazione.
9. **Dialoghi**: Lyra e Orren commentano poco i segreti; reagiscono Pip, Oda e il testo degli oggetti. Collegare di più i personaggi principali alle scoperte è il passo naturale successivo.

## 23. Seconda ondata (dopo la prima consegna)
Chiude tre lacune dichiarate nella sezione 22: segreti ambientali sotto l'obiettivo, tre meccaniche del brief non fatte, Lyra e Orren che non commentavano le scoperte.

**Cinque segreti ambientali nuovi** (totale: 20 ambientali, 27 scoperte). Dettagli in [WORLD_SECRETS.md](WORLD_SECRETS.md).

| Segreto | Area | Meccanica | Richiesta del brief che copre |
|---|---|---|---|
| The Unburnt Letter | Crossing, posto di guardia sull'isola del Cavaliere | Solo la fusione Traccia di Fenice (Brace→Richiamo) disbrucia un biglietto. Brace semplice, un'altra fusione di Brace o l'ordine inverso danno tre suggerimenti diversi. Il fuoco nemico non conta | «Elementi che reagiscono a Echo Forging» (una fusione precisa) |
| The Chorus Crystal | Crossing, isola del Custode | Canta la voce dell'Eco equipaggiato (una nota per Eco) e ne prende il colore; con lo Specchio canta due volte e mostra il Coro | «Un cristallo produce un suono differente in presenza di una determinata abilità», con equivalente visivo |
| The Stilled Stones | Grove, stagnetto vicino al risveglio | Pietre sospese e tremanti che si posano quando cade la Sentinella Radicata e portano al nascondiglio di Ilo | «Dopo un boss, alcune anomalie si attenuano» |
| The Twin Bells | Rifugio, a sud del Cuore | Due campane da colpire entro 0,45 s: col doppio dello Specchio mentre colpisci l'altra, o con un Passo Gemello | «Mirror permette di attivare due interruttori distanti» |
| The Well That Answers | Rifugio, il pozzo | Un Impulso risveglia un dispositivo sul fondo, più antico del Rifugio | «Pulse attiva un antico dispositivo nascosto» |

**Anomalie che si attenuano.**
- Grove: dopo la Sentinella Radicata spariscono le scintille viola e le pietre si posano.
- Crossing: dopo il Cavaliere la nebbia viola si dirada, i frammenti fluttuano più piano e la luce della porta murata diventa calda.
- Lo stato dipende solo dai boss nel salvataggio, quindi è identico dopo un caricamento. Quando il boss cade cambia dal vivo, e il messaggio aspetta la fine delle sue scene.

**Lyra e Orren** commentano 12 scoperte, una volta ciascuna e in ordine di importanza (`src/secrets/talks.ts`). La più importante: il biglietto ritrovato spiega perché Lyra scrive il nome di Teo ogni mattina. Lei lo tiene poi accanto al suo cristallo, e il cambiamento resta visibile nel Rifugio. È lore facoltativa coerente con il canone; la trama principale non cambia.

**Due scene brevi nuove**, saltabili e rivedibili dall'Archivio: *The Eight Voices* (otto voci del Coro e un posto vuoto) e *Everyone Home* (il Rifugio si volta verso le campane). Come le altre, aspettano la fine dei combattimenti.

**Verificato**:
- test logici **154/154** (erano 144). Comprendono tre **lanci reali** del giocatore nella simulazione: Traccia di Fenice sulla cenere (e la Brace semplice che non basta), Passo Gemello sulle campane, e Specchio, dove il doppio colpisce una campana mentre il giocatore colpisce l'altra;
- italiano **1185/1185**;
- build di produzione: bundle da 1.839,5 a **1.877,1 KB** (542 KB gzip);
- screenshot guardati a vista per pietre (prima e dopo il boss), nascondiglio, bacheca e cenere (prima e dopo), cristallo con Brace e con Specchio, porta murata (prima e dopo il Cavaliere), campane (prima e dopo), pozzo, lettera accanto al cristallo di Lyra. Due correzioni nate da qui: il nascondiglio era coperto dalla chioma ed è stato allargato con gli oggetti nella riga visibile; la cenere era invisibile su pietra scura ed è stata schiarita.

**Verificato nel browser** (build di produzione):
- Playwright dei segreti **18/18**, 0 errori: i 12 scenari precedenti più 6 nuovi, tutti con **input reali**:
  - Traccia di Fenice mirata col mouse sulla cenere;
  - lo Specchio equipaggiato davanti al cristallo, con la scena guardata intera;
  - un Passo Gemello tra le campane, con la scena intera;
  - un Impulso nel pozzo;
  - le pietre: prima l'acqua blocca, dopo si cammina fino al nascondiglio;
  - Lyra e la lettera;
- sequenze di fotogrammi delle due scene nuove. Ne sono nate due correzioni: le otto voci erano ammassate (arco più largo) e il nono posto vuoto era quasi invisibile (ora è una sagoma bianca che viene cancellata dall’alto);
- il messaggio sulle anomalie calmate ora aspetta la fine delle scene del boss.

**Regressioni**:
- Fase 5 **12/12**: i 4 scenari prima non verificati passano con attese basate sulle condizioni, e il colpo touch con una scadenza adatta a un telefono lento;
- Fase 6 **11/11**;
- zip di upload **rigenerato**: 570.319 byte, avvio da estratto senza errori.

**La visione del Nono Eco** (C6) mostra ora anche due luoghi conosciuti, completamente diversi: la Crossing intera, con il fiume sotto i ponti, e Hollowmere viva. Sono finestre di memoria come quelle di C7, verificate in sequenza di fotogrammi. La scena dura 31,8 s, dentro i 25–40 richiesti.

**Restano aperti**:
- playtest umani;
- musica in bozza;
- video dello store: vanno rigirati su hardware vero a 60 FPS, perché qui il rendering software li renderebbe scattosi. Le copertine, composte in codice, restano valide;
- nessun test su hardware reale (né Safari/iOS, né anteprima del portale).

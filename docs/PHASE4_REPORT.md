# ECHOBORN — Report della Fase 4 ("The Living Fracture")

Branch `phase-4`, punto di partenza il tag `phase-3-done`. Commit locali, nessun push. Design di riferimento: [PHASE4_DESIGN.md](PHASE4_DESIGN.md).

## 1. Funzionalità implementate (tutte giocabili, nessun pulsante decorativo)
- **The Hollow Refuge**, villaggio esplorabile in 2.5D. Si raggiunge salendo la Guglia del Crossing dopo il Fractured Knight. I nuovi giocatori partono comunque nella Grove, il Rifugio non blocca il primo minuto. Strutture:
  - **Forgia**: il Codex completo, con gli 8 Echi, la matrice delle 56 fusioni, le scoperte, le descrizioni e l'ordine degli slot. Accanto c'è un campo d'allenamento con un manichino che misura il danno al secondo; con lo sblocco arrivano un manichino mobile, uno con scudo (si colpisce solo da nord) e un cerchio di sparring che evoca Skitterling;
  - **Tavolo delle spedizioni**: una carta per modalità più la Daily Fracture. Ogni carta mostra nome, ambiente, difficoltà, durata stimata, obiettivo, ricompense, condizioni speciali, seed, record e chiave. Con lo sblocco si aggiungono l'opzione sfida e la bussola dei modificatori;
  - **Memory Archive**, a schede:
    - Echi e fusioni;
    - imprese (boss, spedizioni, chiavi, record, segreti, tempo);
    - le 8 sfide di maestria;
    - con lo sblocco, lo storico delle run e le fusioni più usate.
  - **Cristallo del Cuore**: 9 sblocchi con le Memory Shards.
  - **Cancello dell'Archivist**, con tre prese che si accendono a ogni Memory Key.
  - **Abitanti**: 4 NPC animati, con battute che cambiano con i progressi.
- **Spedizioni semi-procedurali**: stanze disegnate a mano (17 template, 20×13) combinate da un seed riproducibile. Percorso: ingresso → zona 1 → bivio sicuro/rischioso (entrare in un ramo sigilla l'altro) → incontro speciale → altare della ricompensa → zona 2 → finale → portale → risultati → Rifugio. Due ambienti (Verdant Ruins, Shattered Isles), elementi rispecchiati a caso, nemici, élite e ricompense scelti dal seed.
- **Tre modalità realmente diverse**:
  - **Fracture Hunt**: combattimento a ondate crescenti, élite sul ramo rischioso e nell'incontro speciale, guardiano élite finale con barra del boss;
  - **Lost Memories**: frammenti di memoria, anche oltre le crepe (Blink) e in nicchie segrete dietro muri crepati; enigmi a residuo; finale a cripta;
  - **Echo Surge**: coppia di Echi casuale in prestito, altare dove sostituirne uno, ricompensa per ogni fusione diversa lanciata.
- **Echo Residue**: Blink lascia un **Rift**, Ember un **Cinder**, Mirror un **Node**. Pulse li fa esplodere, Anchor li fissa, Recall li trasporta, il doppio di Mirror li riattiva; gli Echo Warden se ne nutrono. Dettagli in [ECHO_SYSTEM.md](ECHO_SYSTEM.md).
- **Modificatori di run**, 7, tutti con un effetto concreto sul gioco: Fractured Power, Stable Resonance, Residue Weaver, Echo Thirst, Glass Step, Overture, Bulwark. All'altare se ne sceglie uno tra due, fino a un massimo di 3.
- **Élite**: 4 tratti (scudato, rapido, si divide, vendicativo), ognuno con un'aura colorata.
- **Seconda possibilità**: la prima caduta di una spedizione riporta alla porta della stanza, la seconda chiude la run senza perdere nulla di permanente.
- **The Archivist**: tre fasi, registrazione visibile (REC) e replica ostile delle azioni del giocatore, con ogni azione telegrafata. Meccanica di maestria **Echo Backlash**: ciò che la replica rifà sul suo sigillo colpisce lui. Fase 2 con campi temporali; fase 3 con copia temporale e Cancellazione evitabile nelle tre nicchie. Checkpoint prima dell'arena, nessun softlock dopo una sconfitta (testato).
- **Finale**: pagine narrative, ricomposizione del Cuore vista nel Rifugio, +100 schegge, sblocco delle **Fractured Expeditions** (modalità sfida: nemici con il 30% di HP in più, un nemico in più per ondata, élite in ogni zona, +20 schegge) e della sciarpa dorata.
- **Progressione permanente**:
  - Memory Shards con ricompense idempotenti (nessun doppio pagamento);
  - Memory Keys;
  - 8 sfide di maestria;
  - Daily Fracture con seed per data, senza penalità per chi salta un giorno.
- **Localizzazione completa** inglese e italiano: 574 stringhe, incluse le 56 fusioni. Lingua automatica dal locale CrazyGames o dal browser, oppure scelta manuale.
- **Audio**: temi del Rifugio, della spedizione e dell'Archivist, scritti come dati per il sequencer esistente; effetti per sblocco, vittoria, schegge, registrazione, replica, contraccolpo e Cancellazione.
- **Analytics locali**:
  - durata della sessione, tempo attivo e tempo nei menu;
  - spedizioni con esito e durata;
  - fusioni usate, morti e ritentativi, boss;
  - punto di abbandono (area e obiettivo).

## 2. Sistemi modificati
- **Salvataggio v3**: schegge, sblocchi, chiavi, ricompense riscosse, sfide, cosmetici, storia, daily, run (con quella attiva), uso delle fusioni, modificatori trovati, lingua. Migrazione v1/v2 → v3 testata. Una run ancora attiva al caricamento viene marcata come abbandonata.
- **Player**: statistiche ricalcolate da potenziamenti, sblocchi e modificatori; bobine del Risonatore; campi lenti.
- **Nemici**: tratti élite, flag `passive` per i manichini, adozione dei nemici generati durante l'incontro.
- **World**: hook dei residui, eventi per stazioni, dialoghi, frammenti, segreti e Archivist.
- **Renderer**: Rifugio, residui, élite, Archivist e relativi effetti; atmosfera del vuoto per Stacks e Isole.
- **UI**: finestre del Rifugio e della run, selettore della lingua, pausa con "abbandona spedizione".
- **GameScene**: nuove aree, flusso delle spedizioni, finale.

## 3. Nuovi contenuti
- **Aree**: Rifugio (50×40), spedizioni (66×113 generate), Stacks (40×34).
- **Elementi di gioco**:
  - 17 stanze disegnate a mano;
  - 1 boss finale con 3 fasi, una copia temporale e 4 tipi di attacco;
  - 4 tratti élite, 7 modificatori, 3 tipi di residuo;
  - 9 sblocchi, 8 sfide, 3 cosmetici.
- **Grafica** generata a runtime:
  - 5 edifici, Cristallo, cancello a 4 stati, 4 NPC, 3 manichini;
  - scaffali, leggii, altare, muro crepato;
  - sprite dell'Archivist con 6 pose; nuovo terreno a ciottoli.
- **Testi**: storia del finale, battute degli NPC, descrizioni di modalità, sblocchi, modificatori e sfide, tutti in inglese e italiano.

## 4. Test superati
- **`npm test`: 105/105** (erano 67 a fine Fase 3). Elenco in [QA.md](QA.md), sezione 1. Include gli oracoli di equità del Rootbound, del Knight e dell'**Archivist** (vittoria in circa 78 s, 1 danno subito, 3 contraccolpi) e 75 spedizioni generate verificate come completabili.
- Typecheck pulito, build riuscita.
- **Completamento delle spedizioni nella build reale** (`tools/dbg-run.mjs`): Hunt, Lost (con la cripta) e Surge arrivano al portale, ai risultati, alle schegge e alla chiave.
- **Playthrough Fase 4 col bot** (`tools/e2e-p4.mjs`), riassunto:
  - Rifugio e Forgia OK; ricaricamento con schegge, sblocchi e chiavi conservati;
  - **Lost Memories completata dal bot senza assist nei combattimenti**; Hunt completata solo con assist dichiarato;
  - Archivist: il bot ha usato il contraccolpo e raggiunto la fase 3, vittoria con assist;
  - finale, ricomposizione del Cuore, Challenge Mode avviata; 0 errori di console.

  Dettagli in [QA.md](QA.md), sezione 2.
- **Playthrough completo da partita nuova** (`tools/e2e-full.mjs`, ora collegato ai passi della Fase 4): **non completato in questa fase.** Tre tentativi:
  1. il gioco partiva in italiano, perché il browser della macchina è in italiano, e il bot cercava i testi inglesi. Corretto forzando l'inglese nel contesto del bot;
  2. interrotto dalla chiusura della sessione;
  3. invalidato dal carico della macchina: CPU all'88% per altre applicazioni dell'utente. Il bot falliva persino il primo passo, anche con l'assist.

  La copertura reale è quindi questa:
  - il playthrough completo della Fase 3 era stato superato a fine Fase 3; in Fase 4 Grove e Crossing cambiano solo per la Guglia, verificata salendo con il bot, e per la localizzazione;
  - il playthrough della Fase 4 col bot da un salvataggio post-Crossing;
  - le sonde di completamento delle 3 modalità;
  - i test logici.

  In Fase 4 ho trovato e verificato con una sonda dedicata un solo punto del percorso vecchio (il santuario del Mirror): funziona, era il bot ad arrivare qualche pixel troppo lontano.
- **Screenshot alle misure CrazyGames** (Fase 4), tutti leggibili:
  - Tavolo a 800×450;
  - Archivio a 932×430;
  - Cuore a 821×462;
  - Stacks a 1920×1080;
  - Rifugio, Forgia, spedizioni e risultati a 1216×684.
- **Code review** (skill code-review, livello high): 10 segnalazioni, tutte corrette.

## 5. Bug trovati e corretti
Elenco completo in [QA.md](QA.md), sezioni 4–5. In sintesi:
- 10 dalla code review, tra cui un blocco della schermata dei risultati, la coppia di Surge salvata per errore e la Daily dopo mezzanotte;
- 2 nemici bloccati nello stato `spawn` (Archivist e manichino);
- 3 dell'Archivist (raffica che interrompeva la registrazione, contraccolpi multipli, finestra di registrazione);
- 4 di leggibilità e uso nel Rifugio (piazza, pulsanti disabilitati, aree d'interazione, punto di ritorno);
- 2 grafici nelle Stacks.

## 6. Dimensione della build
- `dist/`: **6 file, 1,62 MB** in totale.
- JS 1,58 MB, circa **442 KB con gzip**; erano 395 KB in Fase 3.
- Nessun asset esterno: tutta la grafica e l'audio vengono generati a runtime.

## 7. Performance misurate
- Unica misura disponibile: Chrome headless con rendering **software** (swiftshader), **20–40 FPS** secondo l'overlay di debug. Non è una misura valida dell'hardware reale.
- **60 FPS su desktop non misurati**: serve una GPU reale.
- Limiti attivi:
  - residui: 4 (6 con Weaver);
  - effetti: tetti per famiglia, 220 in totale;
  - particelle: 260 + 120;
  - transitori: 140.
- Le texture di ogni area vengono generate all'ingresso; il Rifugio aggiunge una sheet da 512 px.
- Memory leak: nessuna crescita osservata nei run lunghi (oltre 40 minuti di gioco senza errori), ma nessuna profilazione formale.

## 8. Stato compatibilità CrazyGames
Vedi [CRAZYGAMES.md](CRAZYGAMES.md), con la documentazione riletta il 2026-11-21:
- SDK v3 invariato, locale da `systemInfo.locale`;
- muteAudio prioritario; nessun gameplayStop alla perdita di focus;
- nessun annuncio nel Basic Launch, nessun login, nessun fullscreen custom;
- Data Module con ripiego locale; download iniziale molto sotto i 20 MB.

## 9. Durata stimata del contenuto (design, NON misurata)
| Tratto | Stima per un nuovo giocatore |
|---|---|
| Grove + Crossing (Fasi 2–3) | 15–24 min |
| Primo giro del Rifugio (Forgia, manichini, Tavolo) | 2–4 min |
| Una spedizione | 6–9 min |
| Tre spedizioni per le tre chiavi (più eventuali ripetizioni) | 20–35 min |
| Archivist | 3–5 min a tentativo; più tentativi probabili |
| **Fino al finale** | **circa 45–70 min** |
| Dopo il finale | spedizioni sfida, Daily, sfide di maestria, 56 fusioni, sblocchi (circa 450 schegge in totale) |

Il tempo medio per sessione di 15 minuti è un **obiettivo di design, non un dato misurato**: servono playtest umani e i dati del Basic Launch.

## 10. Limitazioni non verificate
- Prestazioni su GPU reali, smartphone e Chromebook.
- Difficoltà per un umano: spedizioni (il bot muore nelle stanze affollate) e Archivist (equo per l'oracolo, ma non misurato su persone).
- Durata reale, retention D1, conversione: nessun giocatore reale.
- Audio ascoltato da una persona.
- Safari/iOS ed Edge.
- SDK nell'ambiente CrazyGames reale.
- Il bot non ha completato una Fracture Hunt né battuto l'Archivist senza assist; Echo Surge nel playthrough dipende dall'acquisto dello sblocco (verificata con `dbg-run`).

## 11. Problemi aperti
- Il bilanciamento delle stanze Hunt può risultare duro: da verificare con i playtest prima di ritoccare i numeri.
- I frammenti di Lost Memories oltre le crepe richiedono Balzo: l'indicazione c'è, ma va verificata con i tester.
- La sequenza finale è in-engine (Cristallo e particelle) più pagine di testo: non ci sono illustrazioni dedicate.
- Copertine e video (Fase 6) non sono prodotti.
- Gli annunci restano disattivati per il Basic Launch: l'integrazione per il Full Launch è solo predisposta.

## 12. Checklist per playtest umani
Vedi [QA.md](QA.md), sezione 7. In breve:
- primi 60 secondi;
- Grove e Crossing;
- prima impressione del Rifugio;
- una fusione sui manichini;
- una Fracture Hunt (tempo, morti, scelte);
- voglia di un'altra spedizione;
- acquisto al Cuore;
- Lost Memories (residui e cripta);
- Archivist (si capisce la registrazione? si scopre il contraccolpo?);
- cambio lingua;
- voti da 1 a 5.

**Strumenti usati realmente in questa fase**:
- **feature-dev**: skill caricata e seguita nelle sue fasi. Esplorazione e architettura le ho fatte direttamente, sul codice che conoscevo; le domande di chiarimento le ho risolte da solo, come richiesto dal brief, e sono documentate in PHASE4_DESIGN.md.
- **code-review**: eseguita a livello high; il primo tentativo è fallito per un errore di rete.
- **Playwright**: playthrough, sonde e screenshot.
- **frontend-design**: non ri-invocata in questa fase; le finestre seguono lo stile già definito.

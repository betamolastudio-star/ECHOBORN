# ECHOBORN — Report della Fase 5 (The Final Polish, release candidate CrazyGames)

Data: 2026-11-23. Branch `phase-5`, partito dal tag `phase-4-done` (`6781621`). Nessun push, nessun caricamento sul portale.

Regola seguita in tutto il documento: ogni numero viene da una misura fatta davvero in questo ambiente, con lo strumento indicato. Dove una misura manca, è scritto che manca.

---

## 1. Stato reale della Fase 4 verificato all'inizio
- `git status` pulito sul tag `phase-4-done`; 105/105 test logici, typecheck e build di produzione riusciti.
- Strumenti disponibili: skill frontend-design, feature-dev e code-review; Playwright (playwright-core con il Chrome di sistema, rendering software SwiftShader). **Context7 e Superpowers non sono installati** e non sono stati usati. Il ffmpeg incluso in Playwright ha solo l'encoder VP9 e nessun filtro di concatenazione: questo ha deciso il formato dei video (sezione 15).
- Audit visivo con `tools/tour.mjs` (12 scene, screenshot in `test-results/tour-before`). I cinque problemi più gravi, in ordine di impatto:
  1. le finestre sembravano un pannello web generico, non un oggetto del mondo del gioco;
  2. illuminazione piatta, nessuna differenza di atmosfera tra le regioni;
  3. lastricato a griglia regolare, ripetitivo;
  4. il protagonista non si staccava dallo sfondo;
  5. HUD anonimo.
- Il playthrough completo da partita nuova non era mai arrivato in fondo nella Fase 4 (dichiarato nel suo report). In questa fase è stato rieseguito: sezione 7.

## 2. Miglioramenti grafici
Tutti visibili confrontando `test-results/tour-before` e `test-results/tour-after`.
- **Interfaccia a tema "Risonatore"** (`src/ui/theme.css`): cornici in ottone, una crepa viola della Frattura sul bordo superiore delle finestre, rivetti, pulsanti in ottone per le azioni principali e "vetro" per quelle secondarie, linguette di rarità, schede con sottolineatura in ottone, HUD su una targa incorniciata, misuratore della risonanza con tacche, banner dell'obiettivo. Rispetta `prefers-reduced-motion`.
- **Lastricato irregolare**: blocchi di altezza e lunghezza variabili, smussi con luce e ombra, crepe sottili, vene viola nella malta.
- **Atmosfera per regione**: gradazione di colore verticale diversa per Grove, Crossing e Stacks, raggi di sole tra le chiome nella Grove, una pozza di luce calda sotto l'eroe che lo stacca dal fondo.
- **Pulsanti touch** con margini `env(safe-area-inset-*)`.

## 3. Modifiche al combattimento
Nessuna rifinitura nuova dell'impatto (hit-stop, scuotimento e lampi erano già della Fase 3). Le modifiche riguardano la correttezza:
- **élite "Hasty"**: il moltiplicatore di velocità veniva riscritto nella velocità a ogni tick, quindi negli stati che smorzano soltanto (scivolata del Thudhorn, recupero dello Skitterling, Phasemoth a terra) la velocità cresceva fino a circa 19.000 px/s invece di calare. Ora si applica al passo di movimento (`speedFactor`). Test di regressione, verificato anche che fallisca con il codice vecchio.
- **Twofold**: la sfida contava come "fusione che ha colpito l'élite" qualunque colpo arrivato entro 1,2 s da un lancio, anche un fendente. Ora ogni effetto porta l'id della fusione che l'ha creato (`Effect.src`, `World.hitSrc`) e conta solo ciò che tocca davvero l'élite, scudo compreso. Due test, uno con un lancio reale.

## 4. Bilanciamento delle fusioni
`tools/fusion-audit.ts` calcola per ognuna delle 56 fusioni un valore (danno + controllo×2 + difesa×3 + mobilità limitata) per 10 punti di risonanza, dal profilo deterministico del motore. Mediana 2,1. Soglie: debole sotto il 45% della mediana, forte sopra il 220%.
- **Gravitational Prison** (Anchor>Orbit), troppo forte: il pozzo dura 2,8 s invece di 3,5 e ha raggio 38 invece di 44. Efficienza da 9,6 a 7,6 (danno 10→7,5, controllo 15,1→12,3 s).
- **Thorn Boomerang** (Recall>Thorn), troppo debole: ora le spine nascono sotto ogni nemico tagliato dal disco e dove atterra. Danno 0,5→9, controllo 0,6→3,6 s.
- Le fusioni con Mirror risultano basse nel profilo perché il profilo non registra azioni da rigiocare: è un limite della misura, non un dato di gioco, quindi non sono state toccate.
- Tabella delle 56 fusioni rigenerata in `docs/ECHO_SYSTEM.md`.

## 5. Primo minuto
Analizzato sulla mappa e nel codice, **non misurato su persone**. Un Emberling vicino all'inizio dà Ember; la prima ondata del prato dà Blink, la seconda permette di provare la prima fusione. La struttura è rimasta invariata. I tempi del bot (Ember a 200–370 s) dipendono dal rendering software a circa 13 FPS e dal pathfinding del bot, quindi non dicono nulla su un giocatore umano. La telemetria per misurarlo con persone reali è pronta (`firstMove`, `firstAttack`, `firstEcho`, `firstFusion`; procedura in `docs/PLAYTEST_RESULTS.md`).

## 6. Spedizioni e retention
- **"Set out again"** nella schermata dei risultati: riparte subito una spedizione dello stesso tipo, con seed nuovo, senza tornare al Rifugio (Invio la sceglie). La Daily riparte come Fracture Hunt. Telemetria `quickRestart`.
- **Echo Surge** incontra sempre la Sala dell'Altare, quindi lo scambio della coppia avviene in ogni run. Prima l'altare dipendeva dal sorteggio della stanza speciale.
- **Sfida Surgeon** resa ottenibile: con un solo scambio le fusioni distinte possibili sono al massimo 4 (a>b, b>a, poi c>b, b>c), mentre la soglia era 6. Ora è 4, testo inglese e italiano aggiornati.
- Il marcatore "Take a reward from the altar" puntava a volte all'altare della stanza precedente: ora punta all'altare della ricompensa.
- Dopo la seconda possibilità gli élite di una stanza azzerata venivano contati due volte (schegge in più): ora contano solo a stanza conclusa.

## 7. Test desktop
Tutti sulla build di produzione (`vite preview`, porta 4180), Chrome headless con SwiftShader.

**Playthrough completo da partita nuova** (`tools/e2e-full.mjs`, input reali di tastiera e mouse, 9.944 s reali a circa 13–28 FPS):

| Tratto | Esito |
|---|---|
| Grove: brambles, Blink, gap, boulder, Mirror, piastre, uscita | ✅ bot |
| Grove: Ember, Rootbound | ✅ con **assist QA dichiarato** (nemici a 1 HP) |
| Grove: Hollow (Pulse) | ❌ il bot non chiude l'incontro neanche con l'assist; ottiene Pulse e prosegue |
| Crossing: Orbit, Anchor, Drift, Recall, campata, leva, giardino, carta stellare | ✅ bot |
| Fractured Knight | ✅ con assist dichiarato |
| Ricarica dopo la Crossing | ✅ area, Echi, potenziamenti, fusioni conservati |
| Rifugio, Forgia, manichino, avvio di una Hunt | ✅ bot |
| Fracture Hunt, Lost Memories | ❌ il bot muore; Lost con assist: "stuck" |
| Cripta di Lost Memories | ✅ risolta dal bot |
| Ricarica nel Rifugio | ✅ schegge, sblocchi, chiavi, storico |
| Archivist | ❌ non affrontato in questo run: il bot, appena entrato nelle Stacks, è tornato indietro attraversando l'uscita verso il Rifugio (vedi sotto e lo scenario dedicato) |
| Errori di console | 0 |

Indagine sul ritorno al Rifugio: riprodotto con una sonda. Il pathfinding del bot considerava percorribili le celle dell'uscita, che si trova 3,5 tile sotto il punto d'arrivo. Con la tastiera si arriva all'arena senza problemi (verificato: l'Archivist compare e combatte). **Problema del bot, corretto** in `tools/bot.mjs`: non attraversa più le uscite.

**Archivist, finale e Challenge Mode** (`tools/e2e-archivist.mjs`, 532 s, 0 errori). Parte da un salvataggio fixture con le tre chiavi, con l'eroe davanti al cancello.
- Il bot entra nelle Stacks e combatte con input reali. Attiva l'**Echo Backlash** (la replica che colpisce il sigillo), ma perde 3 tentativi su 3.
- Con l'**assist dichiarato** l'Archivist cade. Seguono:
  - le tre pagine del finale;
  - il ritorno al Rifugio con la ricomposizione del Cuore;
  - l'annuncio delle Fractured Expeditions;
  - `story.archivist` e `story.ending` salvati.
- Challenge Mode sbloccata e una spedizione Fractured avviata dal Tavolo.
- Un primo tentativo di questo scenario era fallito perché il bot si era perso nel Rifugio prima del cancello. L'ingresso dal cancello era già verificato con una sonda; da lì in poi lo scenario parte davanti al cancello (fixture).

**Scenari mirati** (`tools/e2e-p5.mjs`): 12/12 superati, 0 errori.

| Scenario | Verifica |
|---|---|
| 13 salvataggio e ripresa | ricarica: area, Echi, coppia, fusioni, schegge conservati |
| 13 salvataggio corrotto | salvataggio principale troncato → recuperato dalla copia di riserva |
| fallimento: morte nella Grove | morte contata, respawn al checkpoint, l'eroe si muove |
| fallimento: spedizione | prima caduta → seconda possibilità; seconda caduta → risultati |
| retention: "Set out again" | nuova run, id diverso, senza passare dal Rifugio |
| fallimento: ritorno | "Return to the Refuge" → Rifugio, run registrata come fallita |
| 14 touch | sezione 8 |

**Spedizioni complete** (`tools/dbg-run.mjs`, nemici sconfitti via handle di debug: verifica che ogni run si possa sempre chiudere, non l'abilità): Hunt (seed 7), Lost (21) e Surge (33) completate, con altare, portale, risultati, ricompense e chiave. Il browser era in italiano: anche i risultati in italiano sono corretti.

## 8. Test mobile
- **Layout** (`tools/layouts.mjs`) a 821×462, 907×510, 1216×684, 1920×1080 e touch a 800×450 e 1080×607: tutti in WebGL, nessun errore; screenshot in `test-results/p5layouts`.
- **Touch reale** (`tools/e2e-p5.mjs`, contesto mobile 800×450, DPR 2, eventi touch via CDP):
  - 5 pulsanti dentro lo schermo, nessuna sovrapposizione, lato minimo 40 px;
  - lo stick virtuale muove l'eroe nella direzione trascinata e si azzera al rilascio;
  - Strike e Echo funzionano;
  - la carta "Fusion discovered" si chiude con un tocco.
- **Non fatto**: prove su smartphone e tablet veri, Safari/iOS, orientamento verticale reale.

## 9. Prestazioni
- Misurate solo con rendering software (SwiftShader, CPU della macchina, che era molto carica): 13–30 FPS. **Non rappresentano una GPU reale** e non le uso per giudicare il gioco.
- Simulazione a passo fisso (60 tick/s, massimo 8 passi per frame): a FPS bassi il gioco resta corretto, non accelera né rallenta.
- Il codice delle copertine è un chunk separato di 4 KB, caricato solo con `?cover=`.
- **Mancano**: misure su hardware reale (GPU desktop, smartphone di fascia media, Chromebook).

## 10. Dimensione della build
| Voce | Valore |
|---|---|
| JS principale | 1.586,3 KB (448,3 KB gzip) |
| CSS | 25,5 KB |
| Font | 2 × woff2, 15,9 KB |
| Zip di upload | 472 KB, 7 file, 1,64 MB non compressi |
| Limiti CrazyGames | 50 MB iniziali (20 MB homepage mobile), 250 MB, 1.500 file |

Tempo fino al canvas nella build estratta dallo zip: 4,1–4,4 s nelle due verifiche, in Chrome headless con SwiftShader e la macchina sotto carico. È un limite superiore pessimistico, non una misura su rete e hardware reali.

## 11. Test automatici
- **Test logici**: 116/116 (erano 105). Nuovi: adapter CrazyGames e persistenza (7), élite Hasty, attribuzione di Twofold (2), altare della Surge, conteggio degli élite.
- **Typecheck** pulito; **build** riuscita.
- **Playwright**: sezioni 7 e 8. Fallimenti: solo nel playthrough col bot (Hollow, Hunt, Lost), dovuti all'abilità del bot a 13 FPS; ognuno è dichiarato con l'eventuale assist.
- Fixture dichiarate: salvataggi preparati (ripresa, spedizioni, Archivist), colpo letale iniettato negli scenari di morte, riposizionamento dell'eroe nello scenario touch, eroe davanti al cancello nello scenario dell'Archivist. Nessun playthrough "normale" usa fixture, salvo l'assist QA dichiarato.

## 12. Bug trovati e corretti
Priorità: P0 blocca il gioco o perde dati; P1 rompe una funzione importante; P2 sbagliato ma aggirabile; P3 cosmetico.

| # | Pri. | Bug | Correzione |
|---|---|---|---|
| 1 | P1 | Salvataggio danneggiato = progressi persi | copia di riserva `echoborn.save.v1.bak`, recupero automatico (test unitario e scenario nel browser) |
| 2 | P1 | Élite Hasty accelerano invece di fermarsi | `speedFactor` |
| 3 | P1 | Finale dell'Archivist perso se si chiude la pagina durante le pagine della storia | al caricamento successivo il finale riparte nel Rifugio |
| 4 | P2 | Sfida Surgeon impossibile | soglia 4 e altare garantito |
| 5 | P2 | Élite contati due volte dopo la seconda possibilità | conteggio a stanza conclusa |
| 6 | P2 | Twofold contava fusioni che non avevano colpito | attribuzione per effetto |
| 7 | P2 | Marcatore della ricompensa verso l'altare sbagliato | filtro sull'altare della ricompensa |
| 8 | P3 | Run abbandonata contata due volte con due ricariche rapide | salvataggio immediato |
| 9 | P3 | `?area=` di debug non validato | lista delle aree note |
| 10 | P2 | Gravitational Prison e Thorn Boomerang fuori scala | sezione 4 |

I numeri 2–9 vengono dalla revisione del codice (skill code-review, livello high, `phase-4-done..phase-5`): 8 segnalazioni, tutte corrette. Nessun P0 trovato. **Nessun P0 o P1 noto resta aperto.**

## 13. Problemi non risolti
- **Difficoltà per un umano sconosciuta**: il bot perde molti combattimenti, ma a 13 FPS e con un'IA semplice. Serve un playtest.
- **Hollow della Grove**: il bot non chiude l'incontro neanche con l'assist. Non è stato riprodotto come bug di gioco e il gioco prosegue, ma va guardato nel primo playtest.
- **Ingresso nelle Stacks**: l'uscita verso il Rifugio è a 3,5 tile dall'arrivo; un passo indietro riporta fuori. È voluto (porta di ritorno), ma un giocatore potrebbe uscire per sbaglio. Da osservare (P3).
- Nessuna nuova rifinitura dell'impatto dei colpi in questa fase.
- Audio non ascoltato da una persona.

## 14. Copertine
`release/covers/`: 1920×1080, 800×1200 e 800×800, PNG composte con la grafica del gioco (`src/dev/cover.ts`, esportate da `tools/covers.mjs`): l'eroe che lancia, Ember e Blink che si fondono sopra di lui, la Frattura, il titolo come unico testo. Riviste a schermo.
**Riserva**: le linee guida chiedono "no blurry or pixelated visuals". Sono pixel art nitida a scala intera, quindi uno stile e non una sgranatura, ma un revisore potrebbe giudicarle diversamente. Per il CTR conviene un'illustrazione dipinta sullo stesso concept: eroe al centro, due Echi che convergono sopra la mano, la Frattura viola dietro, palette notte e ottone, solo il titolo.

## 15. Video
`release/videos/`, entrambi da **gameplay reale** registrato dalla build di produzione in un'unica ripresa continua, senza audio, aperti dalla copertina statica, mai accelerati:
- `echoborn-preview-landscape-1920x1080.webm`: 20,0 s, 29,1 MB;
- `echoborn-preview-portrait-720x1080.webm` (2:3): 20,0 s, 25,7 MB.

Contenuto controllato sui fotogrammi (`tools/video-frames.mjs`): copertina 0–1,5 s; Grove con Gravitational Prison e Shock Step 2–9 s; Corte della Crossing con Briar Gate e Blast Bloom 10–14 s; l'Archivist che registra e rigioca le azioni 14–20 s.
Note:
- per evitare carte e testi a schermo sono state nascoste le scritte di aiuto, segnate come già scoperte tutte le fusioni, e l'Archivist è stato fatto iniziare a registrare subito (fixture dichiarata);
- formato **WebM VP9**, l'unico encoder disponibile qui. La documentazione non indica il contenitore: se il portale rifiutasse il WebM, convertire in MP4 H.264 (per esempio con HandBrake);
- la versione verticale è 720×1080: rapporto 2:3 corretto, ma non 1080 di larghezza. Se il portale volesse 1080×1620, va riesportata.

## 16. Localizzazione
Inglese e italiano completi: 575 stringhe, copertura del 100% verificata dai test (segnaposto identici). Il testo nuovo della Fase 5 ("Set out again" / "Riparti", la nuova sfida Surgeon) è tradotto. Lingua scelta da `systemInfo.locale` di CrazyGames, poi dal browser, poi l'inglese.

## 17. Compatibilità CrazyGames
- SDK v3: `gameplayStart` solo nel gioco vero, `gameplayStop` su pausa e finestre, **nessuna chiamata alla perdita di focus**; `loadingStart/Stop`; `happytime` con limite di frequenza; `muteAudio` prioritario; Data Module con ripiego locale. Coperto da `tests/platform.test.ts`.
- Basic Launch: **nessuna pubblicità** (`ADS_ENABLED = false`, verificato da un test che nessun annuncio viene richiesto), nessun login, nessun fullscreen personalizzato. Full Launch: solo l'architettura (`requestMidgame`), non attivata.
- Zip con `index.html` alla radice, percorsi relativi, nessun sorgente, mappa o segreto. Estratto, servito come sito statico e avviato senza errori (`release/package-check.json`).
- **Non verificato**: l'SDK su crazygames.com (anteprima del portale) e l'opzione "Progress Save" da attivare sul portale.

## 18. Playtest umani
**Non eseguiti.** Non avevo accesso a tester. Procedura, modulo e questionario pronti in `docs/PLAYTEST_RESULTS.md`. Nessun dato è stato inventato.

## 19. Durata di sessione
**Nessun dato reale.** Non posso dire se la media arrivi a 15 minuti. Cosa la sostiene nel design: Grove e Crossing come avventura iniziale, poi spedizioni con seed e ripartenza immediata, chiavi, sblocchi, sfide e Daily. Cosa la minaccia: difficoltà sconosciuta, primo minuto non misurato. I dati arriveranno dalla telemetria del Basic Launch e dai playtest.

## 20. Verdetto: **CONDITIONALLY READY**
Il gioco è completo e stabile nei test: build verificata, SDK corretto, nessuna pubblicità, materiali pronti, nessun P0/P1 noto. Non è "READY" perché mancano verifiche che non si possono fare qui:
1. **playtest umani** (difficoltà, primo minuto, durata di sessione);
2. **hardware reale**: smartphone, GPU desktop, Safari/iOS;
3. **anteprima del portale CrazyGames**: SDK reale, compressione, attivazione di "Progress Save";
4. **accettazione dei materiali**: video WebM (ed eventuale conversione in MP4) e copertine in pixel art.

Nessuna di queste è un difetto noto del gioco. Ognuna però può far emergere problemi che questo ambiente non vede.

# ECHOBORN — The Fractured Echoes

Action RPG 2.5D in pixel art per browser (desktop + mobile), pensato per CrazyGames.
Il cuore del gioco è **Echo Forging**: si raccolgono *comportamenti* di creature (Echi), se ne equipaggiano due nel Risonatore e il loro **ordine** crea una fusione diversa. 8 Echi danno **56 fusioni ordinate**. Mirror rigioca gli ultimi 4 secondi delle tue azioni; Recall fa ripercorrere a un disco la propria traiettoria. Dalla Fase 4 alcune abilità lasciano un **Echo Residue** nel mondo, e il boss finale, **l'Archivist**, registra le tue azioni e le usa contro di te.

**Fase 6: *Chapter One — The Forgotten Futures*.** ECHOBORN diventa un action RPG narrativo. Gli Echi sono azioni di futuri che il mondo non ha tenuto, e la protagonista, Ilo, viene da uno di quei futuri. Nel gioco ci sono:
- un prologo cinematografico saltabile;
- tre personaggi: Lyra, Orren e l'Osservatore;
- dialoghi con ritratti in pixel art;
- sei Echo Memories da ritrovare;
- boss legati alla trama;
- un finale con una scelta che cambia il Rifugio;
- un Diario;
- un leitmotiv che attraversa la colonna sonora (bozze sintetizzate in WebAudio).

**Fase 7: *Secrets of the Fracture*.** Il mondo si scopre anche osservandolo. Nel gioco ci sono:
- **27 segreti**: 20 segreti ambientali, 6 easter egg originali e il grande mistero facoltativo del **Nono Eco**. Si risolvono osservando gli indizi e usando gli Echi in modo creativo: Brace sulle lanterne, Impulso sui funghi, Richiamo sugli ingranaggi, Ancora su un riflesso, Orbita sulle lampade, Balzo nelle fessure;
- **13 Lost Relics** collezionabili e **3 catene di misteri** tra le aree;
- **7 nuove cinematiche** in-engine, saltabili e rivedibili dall'Archivio;
- anomalie che si attenuano dopo i boss, e Lyra e Orren che commentano le scoperte;
- **8 nuove Echo Memories**;
- **14 micro-eventi** con seed riproducibile;
- routine quotidiane nel Rifugio e cambiamenti persistenti del mondo;
- la sezione **Collezione** nel Memory Archive.

Dettagli in [docs/PHASE7_REPORT.md](docs/PHASE7_REPORT.md) e [docs/WORLD_SECRETS.md](docs/WORLD_SECRETS.md).

Canone in [docs/STORY_BIBLE.md](docs/STORY_BIBLE.md), resoconto in [docs/PHASE6_REPORT.md](docs/PHASE6_REPORT.md). La release candidate CrazyGames della Fase 5 resta descritta in [docs/PHASE5_REPORT.md](docs/PHASE5_REPORT.md).

Contenuto:
- **Whispering Grove** e **Shattered Crossing**: avventura iniziale (circa 15–20 min, stima), con i mini-boss Rootbound Sentinel (opzionale) e Fractured Knight.
- **The Hollow Refuge**: villaggio esplorabile oltre la Guglia del Crossing. Contiene:
  - la Forgia, con il campo d'allenamento;
  - il Tavolo delle spedizioni;
  - il Memory Archive;
  - il Cristallo del Cuore, dove si spendono le Memory Shards;
  - il cancello dell'Archivist.
- **Spedizioni rigiocabili semi-procedurali**, in tre modalità:
  - Fracture Hunt;
  - Lost Memories;
  - Echo Surge.

  Le stanze sono disegnate a mano e combinate da un seed riproducibile, con bivio sicuro/rischioso, élite, altari dei modificatori e portale finale. A fine spedizione "Set out again" ne fa partire subito un'altra.
- **The Archivist**, boss finale in tre fasi, con il finale narrativo e lo sblocco delle **Fractured Expeditions** (modalità sfida).
- **Progressione permanente**:
  - 9 sblocchi al Cristallo del Cuore;
  - 3 Memory Keys;
  - 8 sfide di maestria;
  - Daily Fracture con seed giornaliero.
- **Lingue**: inglese e italiano complete (scelta automatica dal locale di CrazyGames o manuale nelle impostazioni).

## Avvio

```bash
npm install
npm run dev        # http://127.0.0.1:5173
npm run build      # typecheck + build di produzione in dist/
npm run preview    # serve dist/ su http://127.0.0.1:4173
npm test           # test logici (node:test, nessuna dipendenza)
```

Parametri URL utili (solo QA, attivi con `?debug=1`):
- `?debug=1` mostra un overlay con FPS, posizione e area, ed espone `window.__echoborn`.
- `&area=crossing|refuge|stacks|expedition` avvia direttamente in un'area.
- `&mode=hunt|lost|surge&seed=123` sceglie la spedizione (con `area=expedition`).
- `&echoes=ember,thorn,recall` concede degli Echi.
- `&at=40,22` teletrasporta alle coordinate indicate, in tile.
- `&lang=it` forza la lingua.
- `&prologue=0` salta il prologo di una partita nuova (anche `&area=` e `&at=` lo saltano).
- `?nosdk=1` non carica l'SDK CrazyGames (avvio più rapido offline).

Strumenti di verifica (richiedono Chrome installato e un server attivo; nei test della Fase 5 il server era `npx vite preview --port 4180`):
```bash
node tools/e2e-full.mjs http://127.0.0.1:4173/ test-results/full   # partita nuova completa: Grove, Crossing, Rifugio, spedizioni, Archivist
node tools/e2e-p4.mjs http://127.0.0.1:4173/ test-results/p4run    # solo la Fase 4, da un salvataggio post-Crossing
node tools/e2e-archivist.mjs http://127.0.0.1:4173/ test-results/a # Archivist, finale e Challenge Mode (salvataggio fixture)
node tools/e2e-p5.mjs http://127.0.0.1:4173/ test-results/p5       # touch, salvataggio e ripresa, percorsi di fallimento, "Set out again"
node tools/dbg-run.mjs http://127.0.0.1:4173/ hunt 7               # una spedizione completabile dall'inizio alla fine
node tools/tour.mjs http://127.0.0.1:4173/ test-results/tour       # 12 scene in screenshot
node tools/e2e-story.mjs http://127.0.0.1:4173/ test-results/story  # storia: prologo, Lyra, memorie, boss, scelta, ricarica, italiano
node tools/prologue-rec.mjs http://127.0.0.1:4173/ test-results/pro # video del prologo di una partita nuova
node tools/artsheet.mjs http://127.0.0.1:5173/                      # foglio di personaggi e ritratti (server di sviluppo)
node tools/probe.mjs http://127.0.0.1:4173/ test-results rootbound # sonda su un singolo incontro
node tools/layouts.mjs http://127.0.0.1:4173/ test-results         # screenshot alle misure CrazyGames
node tools/codexshot.mjs http://127.0.0.1:4173/ test-results       # Codex su iframe piccoli e touch
node tools/uishot.mjs "<url>" out.png 1216 684 KeyE                # screenshot di una finestra dopo dei tasti
node tools/e2e-secrets.mjs http://127.0.0.1:4180/ test-results/s  # Fase 7: segreti, reliquie, cinematiche, repliche, passaggi d'area
node tools/secretshot.mjs http://127.0.0.1:4181/ test-results/sec   # screenshot di tutti i luoghi segreti
BASE=http://127.0.0.1:4180/ node tools/filmstrip.mjs "area=grove&at=48,34" scene:rain 9 2000  # fotogrammi di una scena
node tools/perf-compare.mjs <urlA> <urlB>                           # FPS e oggetti negli stessi punti su due build
node tools/mapdump.ts grove|crossing|refuge                         # mappa in ASCII con coordinate
node tools/phase7-stats.ts                                          # conteggi e durate di progetto delle scene
node tools/i18n-keys.ts --missing                                   # stringhe senza traduzione italiana
node tools/fusion-table.ts                                          # rigenera la tabella delle 56 fusioni
node tools/fusion-audit.ts                                          # efficienza delle 56 fusioni, segnala le anomale
```

Materiali di pubblicazione (dopo `npm run build`, con il server attivo dove serve):
```bash
node tools/release.mjs                                              # zip di upload + verifica della build estratta
node tools/covers.mjs http://127.0.0.1:4173/                        # copertine in release/covers
node tools/video.mjs http://127.0.0.1:4173/ landscape release/videos # video 16:9 (portrait per il 2:3)
```

## Architettura

| Cartella | Contenuto |
|---|---|
| `src/sim/` | Simulazione pura e deterministica (passo fisso 60 tick/s), senza Phaser. Contiene: mondo, giocatore, nemici, boss (`bosses.ts`, `archivist.ts`), pericoli con preavviso, oggetti, élite (`elite.ts`), Echo Residue (`residue.ts`), modificatori di run (`runmods.ts`), oggetti del Rifugio e delle spedizioni |
| `src/sim/echo/` | Echo Forging: dati degli Echi e delle 56 fusioni, registri di vettori, risposte e override, primitive componibili, registratore temporale |
| `src/world/` | Aree: incontri condivisi (`area.ts`), Grove, Crossing, Rifugio (`refuge.ts`), Stacks (`stacks.ts`) |
| `src/world/expedition/` | Stanze disegnate a mano (`rooms.ts`), generatore con seed (`gen.ts`), piano della spedizione (`plan.ts`), area e stato della run (`expedition.ts`) |
| `src/game/` | Salvataggio versionato (v5, con migrazioni) e regole della progressione permanente (`meta.ts`) |
| `src/secrets/` | Fase 7, senza Phaser. Contiene: segreti, Lost Relics e catene come dati (`data.ts`); posizioni, decorazioni e micro-eventi (`layout.ts`); piazzamento idempotente (`place.ts`); il motore che decide cosa significa ogni interazione (`engine.ts`); lo stato nel salvataggio (`state.ts`) |
| `src/story/` | Capitolo Uno come dati: dialoghi, scene, Echo Memories (`script.ts`), stato della storia nel salvataggio (`state.ts`), obiettivo principale (`quests.ts`), posizionamento nelle aree (`place.ts`). Senza Phaser |
| `src/i18n/` | Localizzazione in stile gettext (`L()`/`N()`) con il catalogo italiano |
| `src/art/` | Tutta la pixel art, generata a runtime (nessun file immagine), inclusi il Rifugio e l'Archivist |
| `src/render/` | Ponte simulazione → Phaser: sprite interpolati, profondità 2.5D, preavvisi, residui, effetti, atmosfera |
| `src/audio/` | Effetti e musica sintetizzati in WebAudio: temi di Grove, Crossing, Rifugio, spedizione e Archivist, con strati di combattimento e boss |
| `src/ui/` | Interfaccia DOM: HUD, Codex, finestre del Rifugio (`RefugeUI.ts`), finestre della run (`RunUI.ts`), dialoghi e sottotitoli (`StoryUI.ts`), Diario (`JournalUI.ts`), impostazioni, touch |
| `src/scenes/` | `BootScene` (arte a runtime, prologo per una partita nuova), `GameScene` (un'area per volta), `Director` (scene narrative), `PrologueScene` (chunk separato), `ReplayScene` (repliche dall'Archivio), `stage.ts` (effetti di scena della Fase 7) |
| `src/platform/` | Adapter CrazyGames SDK v3, persistenza astratta, telemetria locale di sviluppo |

Documenti:
- [docs/GDD.md](docs/GDD.md): game design document.
- [docs/PHASE4_DESIGN.md](docs/PHASE4_DESIGN.md): design della Fase 4.
- [docs/ECHO_SYSTEM.md](docs/ECHO_SYSTEM.md): sistema delle fusioni, Echo Residue e tabella delle 56 fusioni.
- [docs/QA.md](docs/QA.md): test e checklist per i tester.
- [docs/CRAZYGAMES.md](docs/CRAZYGAMES.md): conformità e materiali per la pubblicazione.
- [docs/PHASE3_REPORT.md](docs/PHASE3_REPORT.md), [docs/PHASE4_REPORT.md](docs/PHASE4_REPORT.md), [docs/PHASE5_REPORT.md](docs/PHASE5_REPORT.md): resoconti delle fasi.
- [docs/PLAYTEST_RESULTS.md](docs/PLAYTEST_RESULTS.md): procedura dei playtest umani (non ancora eseguiti).
- [docs/RELEASE_CHECKLIST.md](docs/RELEASE_CHECKLIST.md): cosa è pronto e cosa resta da fare per il caricamento.
- [docs/STORY_BIBLE.md](docs/STORY_BIBLE.md), [docs/NARRATIVE_FLOW.md](docs/NARRATIVE_FLOW.md): canone e percorso del Capitolo Uno.
- [docs/CINEMATIC_SYSTEM.md](docs/CINEMATIC_SYSTEM.md): scene dichiarative, dialoghi, Echo Memories.
- [docs/SOUNDTRACK_PLAN.md](docs/SOUNDTRACK_PLAN.md): leitmotiv, cue sheet, specifiche per un compositore.
- [docs/PHASE7_REPORT.md](docs/PHASE7_REPORT.md): resoconto della Fase 7.
- [docs/WORLD_SECRETS.md](docs/WORLD_SECRETS.md), [docs/EASTER_EGGS.md](docs/EASTER_EGGS.md), [docs/LOST_RELICS.md](docs/LOST_RELICS.md): registri dei segreti, degli easter egg e delle reliquie.
- [docs/CINEMATIC_EXPANSION.md](docs/CINEMATIC_EXPANSION.md): le sette cinematiche nuove.

## Licenze
Codice, grafica, musica ed effetti sonori sono originali di questo progetto. Font: Pixelify Sans (SIL OFL 1.1), licenza in `public/licenses/`.

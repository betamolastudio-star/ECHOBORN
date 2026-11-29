# QA — Fase 7 (*Secrets of the Fracture*: segreti, reliquie, cinematiche)

Date: 2026-11-28 / 29. Branch `phase-7`, partito dal tag `phase-6-done`.
- **Build di produzione**: servita con `vite preview` sulla porta 4180.
- **Confronti**: build della Fase 6 sulla porta 4182, da un worktree separato.
- **Browser**: Chrome headless con rendering software. In questo ambiente il gioco gira a 5-12 FPS secondo il carico della macchina, e a frame rate basso la simulazione rallenta (comportamento preesistente, uguale nella Fase 6).

## Seconda ondata (2026-11-29): cinque segreti nuovi, anomalie, commenti
Commit di partenza `3264efc`; nuovi controlli dopo la verifica nel browser.

**Test logici: 154/154** (erano 144). I 10 nuovi in `tests/secrets.test.ts` coprono:
- Traccia di Fenice: tre suggerimenti per i tentativi sbagliati, fuoco nemico ignorato, una volta sola, la pagina dopo il caricamento;
- un **lancio reale** di Traccia di Fenice dal giocatore nella simulazione, e la Brace semplice che non basta;
- il cristallo del Coro: una voce per Eco portato, la doppia voce con lo Specchio;
- le campane: una da sola, una camminata troppo lenta, un Impulso. E due prove reali nella simulazione: **Passo Gemello**, e **Specchio**, con il doppio che colpisce una campana mentre il giocatore colpisce l'altra;
- il pozzo;
- le pietre: prima e dopo il boss, dal vivo e dopo il caricamento;
- le anomalie della Crossing;
- i commenti di Lyra e Orren.

Italiano: **1185/1185** stringhe.

**Playwright, scenari nuovi in `tools/e2e-secrets.mjs`** (build di produzione, input reali):

| Scenario | Come | Esito |
|---|---|---|
| The Unburnt Letter | Brace+Richiamo equipaggiati, mouse sulla cenere, K: la fusione disbrucia il biglietto; lettura con Invio | ✅ |
| The Chorus Crystal | Specchio equipaggiato, E sul cristallo, scena *The Eight Voices* guardata fino alla fine | ✅ (controllo restituito, zoom 1) |
| The Twin Bells | Balzo+Specchio, mouse sulla seconda campana, K: un Passo Gemello suona le due campane insieme; scena *Everyone Home* intera | ✅ (nastri rimasti) |
| The Well That Answers | Impulso mirato sul pozzo | ✅ |
| The Stilled Stones | prima del boss si tiene premuto S: l'acqua blocca; dopo si cammina sulle pietre fino al nascondiglio | ✅ |
| Lyra e la lettera | E su Lyra nel Rifugio: il dialogo, poi la lettera accanto al suo cristallo | ✅ |

**Regressione della suite completa** (18 scenari): **18/18**, 0 errori di console: i 12 scenari della prima consegna più i 6 nuovi.

**Verifiche visive**, controllate a vista:
- schermate di tutti i luoghi nuovi, prima e dopo;
- sequenze di fotogrammi delle due scene nuove (`tools/filmstrip.mjs`).

Correzioni nate da qui:
- nascondiglio coperto dalla chioma: allargato, oggetti nella riga visibile;
- cenere invisibile su pietra scura: schiarita;
- le otto voci del Coro ammassate: arco più largo;
- il nono posto vuoto quasi invisibile: ora è una sagoma bianca che tremola e viene cancellata dall'alto;
- il messaggio sulle anomalie calmate arrivava sopra la memoria del boss: ora aspetta la fine delle sue scene.

Una sonda (`tools/dbg-bells.mjs`) ha confermato che fumetti e campane funzionano. Nella prima sequenza mancavano solo perché a 18–35 FPS le scene scorrono al rallentatore, un comportamento già noto.

**Regressione della Fase 5** (`tools/e2e-p5.mjs`): **12/12**, 0 errori.
- I 4 scenari che non risultavano verificati ora passano: morte e respawn, seconda possibilità, risultati, *Set out again*. Bastava sostituire le attese fisse (15 e 30 secondi) con attese su condizioni: eroina viva e controllabile, carta dei risultati, nuova spedizione.
- Con la stessa correzione passa anche il colpo touch. Nella vista mobile (800×450 a densità doppia, qui 3–5 FPS) superava la vecchia scadenza di 3 secondi. Una sonda (`tools/dbg-touch.mjs`) ha confermato che il tocco arriva e il colpo parte.

**Regressione della Fase 6** (`tools/e2e-story.mjs`): **11/11**, 0 errori.

**Pacchetto di upload rigenerato**: 569.925 byte, 8 file, 1,94 MB estratti. L'avvio da estratto non dà errori né richieste fallite.


## Test logici: 144/144
I 122 della Fase 6, più 22 in `tests/secrets.test.ts`:
- salvataggio v5: migrazione da v4 e dati ostili scartati campo per campo;
- integrità dei dati: id unici, catene che puntano a cose reali, conteggi sugli obiettivi, testi sotto i 160 caratteri;
- **raggiungibilità**: una visita in ampiezza sulla mappa vera di ogni area verifica che ogni oggetto, reliquia e memoria sia raggiungibile a puzzle risolto, e che i luoghi nascosti **non** lo siano prima (anche con e senza Balzo);
- percorsi completi dall'indizio alla ricompensa per i segreti, compresi il Nono Eco su tre aree e le catene;
- regressioni della revisione del codice:
  - lanterna e cassetto rigiocabili;
  - memorie interrotte riconciliate al caricamento, senza pagare due volte;
  - Ancora che attraversa gli oggetti;
  - stati visivi ripristinati;
- determinismo delle decorazioni.

Italiano: **1095/1095** stringhe (`node tools/i18n-keys.ts`).

## Playwright della Fase 7: `tools/e2e-secrets.mjs`
| Scenario | Come | Esito |
|---|---|---|
| L'Albero Cavo | **input reali**: camminare nella fessura, E sul diario e lettura con Invio, Brace mirata col mouse sulla lanterna, memoria saltata con Esc, E sulla reliquia, ricarica della pagina | ✅ |
| C1 *The Memory of Rain* | a piedi nella zona, guardata intera | ✅ (21,2 s; controllo restituito, zoom 1, la pioggia smette) |
| C3 *The Watcher Returns* | a piedi sul belvedere (ponte già trattenuto), skip immediato | ✅ |
| Il Nono Eco | indizi da fixture; apertura del sigillo, ingresso a piedi, E sul Risonatore, visione, ricompense, ricarica | ✅ |
| Replica dall'Archivio | E sull'Archivio, scheda *Replays*, *Watch*, Esc | ✅ (salvataggio identico prima e dopo) |
| C5 *The Archivist's Warning* | primo ingresso nelle Stacks | ✅ (20,9 s) |
| C7 *A World Remembered* | ingresso nel Rifugio dopo il finale con 10 memorie | ✅ (nessun residuo) |
| C4 *Orren's Regret* | E sulla scrivania dopo la confessione, dialogo letto con Invio | ✅ (reliquia; musica del Rifugio ripristinata) |
| C2 *The Last Dinner* | E sul cristallo della tavola | ✅ (reliquia, segreto) |
| Easter egg | eventi d'Impulso da fixture sui funghi; i tre oggetti del guardiano | ✅ (sciarpa *Mossback*) |
| Collezione | Pausa, Diario, *Collection*, schede in italiano a 800×450 | ✅ (sta nello schermo) |
| Passaggio d'area | Grove → Crossing → Rifugio camminando | ✅ |

**Risultato finale sulla build definitiva**: **12/12**, 0 errori di console. Nel giro completo 11/12: la pioggia non partiva perché a 5-6 FPS il test camminava troppo poco per entrare nella zona. Con il test che cammina finché la scena parte, C1 passa (29,2 s). Nei tre giri precedenti, con la macchina più veloce, lo stesso scenario passava già.

## Regressione
- **Fase 6** (`tools/e2e-story.mjs`): **11/11**. Lo scenario dell'Archivio ora cammina fino all'arena dopo la nuova cinematica C5.
- **Fase 5** (`tools/e2e-p5.mjs`): dipende dal frame rate della macchina.
  - Con la macchina più veloce: 10/12. I 2 fallimenti erano il bug dei passaggi d'area, corretto (sotto).
  - Con la macchina più lenta: 8/12. La build della **Fase 6**, nelle stesse condizioni, fa 7/12 con gli stessi fallimenti (morte e respawn, seconda possibilità, risultati, "Set out again"): i tempi d'attesa dei test non bastano a 5-6 FPS.
  - **Questi quattro scenari non sono verificati oggi in nessuna delle due build.**

## Verifiche visive (controllate a vista)
- `tools/secretshot.mjs`: circa 30 luoghi nuovi nelle tre aree (vuoti e risolti).
- `tools/filmstrip.mjs`: fotogrammi in sequenza di pioggia, Cena, Rimpianto, Nono Eco, *A World Remembered*, Riflesso, Ricordo Sbagliato, il Cuore che canta, l'Orologio, la Panoramica.
- La Collezione e il Diario in italiano a 800×450.

Gli errori trovati così sono elencati in [PHASE7_REPORT.md](PHASE7_REPORT.md), sezione 18. Tra questi:
- funghi coperti dagli alberi;
- la Camera Dimenticata visibile da fuori;
- didascalie sopra le finestre di memoria;
- la famiglia della Cena poco leggibile;
- il riflesso fuori dalla cornice.

## Performance
`tools/perf-compare.mjs`: stessi punti, stessa macchina, build della Fase 6 e della Fase 7. Frame rate uguale entro il rumore; oggetti visibili ridotti dal culling. Tabella in [PHASE7_REPORT.md](PHASE7_REPORT.md), sezione 15.

## Revisione del codice
Skill **code-review**, livello high, `phase-6-done..HEAD`: 7 segnalazioni (3 importanti e 4 minori), **tutte corrette** e coperte da test dove possibile.

Durante i test Playwright è emerso inoltre un **bug grave della Fase 7**: la pulizia della scena azzerava lo zoom di una camera già distrutta, e un passaggio d'area poteva bloccare il gioco. Corretto e coperto da uno scenario nuovo.

## Checklist per i tester (esplorazione)
Il protocollo è in [PLAYTEST_RESULTS.md](PLAYTEST_RESULTS.md), sezione *Esplorazione e segreti*. In breve:
- **non** dire nulla dei segreti;
- annotare quali indizi vengono capiti;
- annotare dove ci si blocca per più di 2 minuti;
- annotare quali cinematiche vengono saltate;
- annotare cosa si ricorda il giorno dopo.

---

# Storico: Fase 6 (*The Forgotten Futures*: storia e cinematiche)

Data: 2026-11-23. Branch `phase-6`, partito dal tag `phase-5-done`. Build di produzione su `vite preview` (porta 4180), Chrome headless con rendering software.

## Test logici: 122/122
I 116 della Fase 5, più `tests/story.test.ts` (6):
- migrazione del salvataggio v3→v4 senza perdite;
- round trip e dati ostili;
- idempotenza di scene, memorie, incontri e scelte;
- obiettivo principale dall'inizio alla fine;
- integrità di dialoghi e scene (attori, lunghezza delle righe, scelte);
- Echo Memories su terreno calpestabile.

Typecheck pulito. Italiano: 736/736 stringhe.

## Playwright narrativo: `tools/e2e-story.mjs`
Fixture dichiarate per scenario. Gli input dentro le scene sono veri (tasti, clic, tocco).

| # | Scenario | Fixture | Esito |
|---|---|---|---|
| 1 | Prologo visto per intero, partita nuova | nessuna | ✅ 28,4 s fino al gioco |
| 2 | Prologo saltato subito | nessuna | ✅ 1,1 s fino al gioco |
| 3 | Prologo rivisto dal menu di pausa | salvataggio nella Grove | ✅ |
| 4 | Primo incontro con Lyra, camminando nel trigger | primo Echo concesso | ✅ |
| 5 | Echo Memory completa, poi saltata | posizione nella radura | ✅ (20 s la memoria completa) |
| 6 | Rovine della Crossing all'arrivo | salvataggio dopo la Grove | ✅ |
| 7 | Cavaliere: scena d'ingresso, sconfitta, memoria del ponte, Watcher | Cavaliere abbattuto via `die()` | ✅ |
| 8 | Orren, poi Lyra nel Rifugio, poi il Diario | salvataggio nel Rifugio | ✅ |
| 9 | Archivist: ingresso, sconfitta, Esc fermo alla scelta, *Let it rest*, finale, risposta condizionale di Lyra | Archivist abbattuto via `die()` | ✅ |
| 10 | Pagina ricaricata durante l'Ultima Pagina: scelta riproposta, ricompensa pagata una volta | — | ✅ scelta riproposta nel Rifugio, ricompensa pagata 1 volta |
| 11 | Dialogo in italiano a 800×450, dentro il riquadro | lingua italiana | ✅ 5 righe, nessuna fuori dal riquadro |

In ogni scenario, alla fine, il giocatore si muove e l'input è attivo. Errori di console: 0.

## Regressione del gameplay
- `tools/e2e-p5.mjs` (touch, salvataggio e ripresa, salvataggio corrotto, percorsi di fallimento, "Set out again"): 12/12 superati.
- `tools/dbg-run.mjs`: Hunt, Lost e Surge completate.

## Revisione del codice
Skill code-review, livello high, `phase-5-done..phase-6`: 8 segnalazioni, tutte corrette. Elenco in [PHASE6_REPORT.md](PHASE6_REPORT.md), sezione 15.

## Checklist per i tester (storia)
In [PLAYTEST_RESULTS.md](PLAYTEST_RESULTS.md), sezione "Capitolo Uno".

---

# Storico: Fase 5 (release candidate CrazyGames)

Data: 2026-11-23. Build: Phaser 3.90.0, Vite 8, TypeScript 5.9. Branch `phase-5`, partito dal tag `phase-4-done`.
Tutte le verifiche nel browser usano la build di produzione (`vite preview` sulla porta 4180) e Chrome headless con rendering software (SwiftShader, 13–30 FPS con la macchina carica).

I risultati tecnici (questo documento) vanno tenuti separati dal divertimento e dalla difficoltà, che richiedono playtest umani: procedura in [PLAYTEST_RESULTS.md](PLAYTEST_RESULTS.md).

## 1. Test logici — `npm test`: 116/116 superati
| File | Test | Copertura |
|---|---|---|
| `tests/sim.test.ts` | 21 | Grove, registratore temporale, fusioni, determinismo, salvataggi |
| `tests/echo2.test.ts` | 16 | Echo Forging 2.0: tutte le 56 fusioni si lanciano e si risolvono |
| `tests/phase3.test.ts` | 30 | Crossing, nemici, mini-boss con oracolo di equità, checkpoint |
| `tests/phase4.test.ts` | 12 | Salvataggi v3 e migrazioni, sblocchi, ricompense idempotenti, Daily, localizzazione al 100% |
| `tests/expedition.test.ts` | 8 | 75 spedizioni completabili, seed, varietà. **Nuovi**: altare garantito nella Surge, élite contati una volta |
| `tests/residue.test.ts` | 16 | Echo Residue, modificatori, élite. **Nuovi**: élite Hasty, Twofold con lancio reale |
| `tests/archivist.test.ts` | 6 | Registrazione, contraccolpo, fasi, oracolo di equità |
| `tests/platform.test.ts` | 7 | **Nuovo**: adapter CrazyGames (eventi idempotenti, happytime limitato, locale, muto, nessun annuncio nel Basic Launch, assenza dell'SDK), Data Module e ripiego locale, salvataggio corrotto recuperato dalla copia di riserva, storage rotto → memoria |

Typecheck `tsc --noEmit`: pulito. Build di produzione: riuscita.

## 2. Playwright sulla build di produzione
Per ogni scenario del brief: strumento ed esito.
- **Fixture**: uno stato preparato e dichiarato.
- **Assist**: l'aiuto QA dichiarato (nemici a 1 HP), riportato a parte rispetto alle vittorie del bot.

| # | Scenario | Strumento | Esito |
|---|---|---|---|
| 1 | Nuovo giocatore | `e2e-full.mjs` | ✅ partita nuova, input reali |
| 2 | Prima fusione | `e2e-full.mjs`, `e2e-p5.mjs` | ✅ |
| 3 | Completamento della Grove | `e2e-full.mjs` | ✅ con assist su Ember e Rootbound; l'Hollow non è stato chiuso dal bot |
| 4 | Accesso alla Shattered Crossing | `e2e-full.mjs` | ✅ bot |
| 5 | Mini-boss (Fractured Knight) | `e2e-full.mjs` | ✅ con assist |
| 6 | Ritorno al Rifugio | `e2e-full.mjs`, `e2e-p5.mjs` | ✅ |
| 7 | Spedizione | `dbg-run.mjs` (3 modalità), `e2e-full.mjs` | ✅ tutte completabili; ❌ il bot perde Hunt e Lost |
| 8 | Ricompensa | `dbg-run.mjs` | ✅ schegge, chiave, altare |
| 9 | Progressione permanente | `e2e-full.mjs` | ✅ acquisto al Cuore; chiavi e sblocchi conservati dopo la ricarica |
| 10 | Archivist | `e2e-archivist.mjs` (fixture) | ✅ con assist: il bot entra, attiva l'Echo Backlash ma perde 3 volte |
| 11 | Fine della storia | `e2e-archivist.mjs` (fixture) | ✅ pagine del finale, Cuore ricomposto, `story.ending` salvato |
| 12 | Challenge Mode | `e2e-archivist.mjs` (fixture) | ✅ sbloccata; una spedizione Fractured avviata dal Tavolo |
| 13 | Salvataggio e ripresa | `e2e-p5.mjs`, `e2e-full.mjs` | ✅ anche un salvataggio corrotto viene recuperato |
| 14 | Input touch | `e2e-p5.mjs` | ✅ pulsanti, stick, Strike, Echo, carta chiusa col tocco |
| — | Fallimento: morte nella Grove | `e2e-p5.mjs` | ✅ respawn al checkpoint |
| — | Fallimento: due cadute in spedizione | `e2e-p5.mjs` | ✅ seconda possibilità, poi risultati e rientro |
| — | Retention: "Set out again" | `e2e-p5.mjs` | ✅ nuova run senza passare dal Rifugio |

Dettagli e numeri: [PHASE5_REPORT.md](PHASE5_REPORT.md), sezioni 7 e 8. Errori di console in tutti i run: 0.

## 3. Verifiche visive
- Tour di 12 scene prima e dopo il restyling (`tools/tour.mjs`; `test-results/tour-before` e `tour-after`).
- Sei misure CrazyGames (`tools/layouts.mjs`): 821×462, 907×510, 1216×684, 1920×1080, touch 800×450 e 1080×607.
- Copertine e video controllati sui fotogrammi (`tools/video-frames.mjs`).

## 4. Revisione del codice (code-review, livello high, `phase-4-done..phase-5`)
8 segnalazioni, tutte corrette, con test dove possibile:
1. élite Hasty che accelerano invece di rallentare;
2. sfida Surgeon impossibile;
3. marcatore della ricompensa sull'altare sbagliato;
4. élite contati due volte dopo la seconda possibilità;
5. Twofold che contava fusioni mai arrivate sull'élite;
6. finale dell'Archivist perso chiudendo la pagina durante la storia;
7. run abbandonata contata due volte;
8. `?area=` di debug non validato.

Priorità e correzioni: report, sezione 12.

## 5. Non verificato / limiti
- **Prestazioni su hardware reale** (GPU, smartphone, Chromebook): i test girano con rendering software.
- **Difficoltà umana**: il bot muore spesso, ma gioca a 13 FPS con un'IA semplice.
- **Durata delle sessioni e retention**: nessun dato reale.
- Audio non ascoltato da una persona.
- Safari/iOS ed Edge; SDK nell'ambiente CrazyGames reale.

## 6. Checklist per tester umani (25–30 min, registrare lo schermo)
1. Partita nuova: annotare quando si muove, combatte e ottiene il primo Echo (atteso entro 60 s).
2. Completare Grove e Crossing: segnalare ogni momento di confusione.
3. Salire la Guglia: è chiaro cosa fare nel Rifugio? Quale struttura si visita per prima?
4. Provare una fusione sui manichini della Forgia.
5. Fare una Fracture Hunt: annotare il tempo, le morti, se si è capito il bivio e cosa si è scelto all'altare.
6. Alla fine della spedizione: si preme "Set out again"? Perché?
7. Comprare qualcosa al Cuore.
8. Fare Lost Memories: si capiscono il residuo e la cripta senza aiuto esterno?
9. Archivist: si capisce che registra? Qualcuno scopre da solo il contraccolpo sul sigillo? Annotare tentativi e tempo.
10. Cambiare lingua nelle impostazioni.
11. Valutare da 1 a 5 il divertimento, la chiarezza, la difficoltà e la voglia di continuare.

## 7. Dati di sessione (locali, nessun dato personale)
`DevTelemetry` registra:
- pietre miliari e tempi, inclusa la ripartenza rapida (`quickRestart`);
- tempo di gioco attivo e tempo nei menu;
- spedizioni iniziate, completate e fallite, con la durata;
- fusioni usate; morti e ritentativi; boss sconfitti;
- il **punto d'uscita**, cioè area e obiettivo quando la pagina viene nascosta o chiusa.

Esportazione da console: `echobornTelemetry.export()`. Nessun dato viene inviato a server.

---

## Storico: Fase 4 (2026-11-21, `phase-3-done..phase-4`, 105 test)

### Verifiche nel browser
- `tools/dbg-run.mjs`: Fracture Hunt, Lost Memories ed Echo Surge completate (nemici sconfitti via handle di debug).
- `tools/e2e-p4.mjs`, da un salvataggio post-Crossing:
  - Rifugio e Forgia OK;
  - Hunt completata con assist;
  - Lost Memories completata dal bot, cripta con assist;
  - Archivist vinto con assist dopo che il bot aveva raggiunto le fasi 2 e 3 e attivato il contraccolpo;
  - finale, Cuore ricomposto, Challenge Mode avviata;
  - 0 errori.
- Il playthrough completo da partita nuova non era stato completato.

### Revisione del codice
10 segnalazioni, tutte corrette:
1. P/Tab chiudevano i risultati;
2. Skitterling di Splitting fuori dall'incontro;
3. coppia di Echo Surge scritta nel salvataggio;
4. Cuore già ricomposto;
5. cambio lingua che abbandonava la run;
6. Twofold;
7. campo d'allenamento;
8. Daily dopo mezzanotte;
9. sparring dopo una caduta;
10. quarto modificatore scartato.

### Bug trovati e corretti
- Boss e manichini bloccati nello stato `spawn`.
- Raffica dell'Archivist durante la registrazione.
- Più contraccolpi per replica.
- Durata della registrazione.
- Portata del Tavolo e del Cuore.
- Porta 4173 occupata da un'altra applicazione: da allora i test usano la porta 4180.

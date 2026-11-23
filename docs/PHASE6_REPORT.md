# ECHOBORN — Report della Fase 6: *The Forgotten Futures*

Data: 2026-11-23. Branch `phase-6`, partito dal tag `phase-5-done`. Nessun push, nessuna pubblicazione.

**Legenda**:
- ✅ **implementato e verificato**: funziona nel gioco ed è stato provato;
- 🟡 **bozza**: funziona, ma non è il prodotto finale (per esempio la musica sintetizzata);
- 📄 **specifica**: progettato e documentato, non costruito.

Nessuna durata, opinione o dato di giocatori è stato inventato.

Documenti della fase:
- [STORY_BIBLE.md](STORY_BIBLE.md): canone;
- [NARRATIVE_FLOW.md](NARRATIVE_FLOW.md): beat, trigger e id;
- [CINEMATIC_SYSTEM.md](CINEMATIC_SYSTEM.md): motore delle scene;
- [SOUNDTRACK_PLAN.md](SOUNDTRACK_PLAN.md): musica.

---

## 1. Stato iniziale della Fase 5
Verificato prima di modificare il progetto:
- `git status` pulito sul tag `phase-5-done`; 116/116 test logici; typecheck pulito; build di produzione avviata sulla porta 4180.
- Strumenti disponibili e usati: Playwright (Chrome di sistema), le skill frontend-design, feature-dev e code-review. Context7 e Superpowers non sono installati.
- Narrativa esistente: il GDD nomina la protagonista **Ilo**; c'erano alcuni cartelli di lore, abitanti con battute di servizio e tre "pagine" finali dopo l'Archivist. Non c'erano un sistema di dialoghi, cinematiche, obiettivi narrativi né personaggi di storia.
- Audio: musica sintetizzata in WebAudio a tabelle, senza un tema ricorrente.
- Salvataggi: v3, con `story` ridotto a tre booleani.
- Nessun problema bloccante ereditato. Checkpoint: branch `phase-6`.

## 2. Nuovo impianto narrativo ✅
Canone completo in [STORY_BIBLE.md](STORY_BIBLE.md). In breve:
- la città di Velmara ha **forgiato** un futuro cucendo frammenti di futuri possibili; il mondo ne poteva tenere uno solo e lo ha cancellato insieme alle persone che ci vivevano;
- gli **Echi** sono azioni di quei futuri non tenuti, ed è per questo che il Risonatore può registrarle e combinarle;
- Ilo è nata nel futuro cancellato (*Echoborn*). Il gioco lo rivela gradualmente, con una falsa pista (Lyra: "forse sei più vecchia di quanto sembri").

Il mondo ha regole scritte: cosa può fare un'eco, cosa non può fare il Risonatore (riportare indietro una persona). La bible elenca cosa sa e cosa vuole ogni personaggio, i misteri risolti e quelli lasciati aperti. Il momento umano è la sciarpa: la protagonista porta dall'inizio quella di Teo, il fratello cancellato di Lyra.

## 3. Prologo ✅
`src/scenes/PrologueScene.ts`, in un **chunk separato da 6,7 KB** (2,9 KB gzip), scaricato solo per una partita nuova o quando si rivede il prologo dal menu. Quattro quadri:
1. **The Last Memory**: un cristallo nel buio, poi Velmara viva (torre con campana, sette ponti, persone, un uccello); la camera sale.
2. **The Fracture**: la musica si interrompe, una crepa si apre nel cielo, tutto si ferma (campana a metà oscillazione, uccello sospeso, persone immobili), poi la città si scompone in particelle di tempo.
3. **The Forgotten One**: corsa attraverso i frammenti, la sagoma di Ilo, il Risonatore che si accende, e per un istante altre versioni di lei.
4. **The Awakening**: nero e vento, poi nella Grove "gli occhi si aprono" (palpebre in CSS) e il controllo passa al giocatore.

Sottotitoli in inglese e italiano, bande nere, pulsante Skip ed Esc attivi da subito. Si rivede con *Pausa → Rivedi il prologo*.

**Misure** (Playwright sulla build di produzione):
- durata reale 28,4–28,9 s dalla comparsa dello Skip all'arrivo nella Grove, contro i circa 23 s di timeline: il resto è la lentezza del rendering software;
- con lo skip, 1,0–1,3 s fino al gameplay.

## 4. Personaggi ✅
Sprite 24×28 (stessa scala e stesso contorno dell'eroe), animazioni idle e ritratti 48×48 con tre espressioni (neutra, sorriso, preoccupata) per i personaggi principali. Tutto generato a runtime, nessun file immagine.

| Personaggio | Silhouette e palette | Ruolo reale nel gioco |
|---|---|---|
| **Lyra**, The Memory Keeper | Mantello ottanio, sciarpa ocra, treccia, bussola-scheggia viola | Guida dopo il primo combattimento, nelle rovine e nel Rifugio. Il suo arco è il nome Teo; la scelta finale cambia le sue battute |
| **Orren**, The Last Artificer | Alto e curvo, barba bianca, occhiali da artefice, grembiule bruciato, bracciale d'ottone | Prende il posto della fucina (Oda diventa la sua apprendista). Riconosce il proprio marchio; con le tre chiavi confessa di aver costruito il Risonatore del Coro |
| **The Watcher** | Figura incappucciata, niente volto, una luce viola al petto, una sciarpa sbiadita | Tre apparizioni: oltre il varco della Grove, sul ponte dopo il Cavaliere, sul tetto dell'Archivio nel finale |
| **Archivist (Vael)** | Ritratto con maschera e sigillo d'oro; versione incrinata nel finale | Parla all'ingresso, durante le fasi e nell'Ultima Pagina |
| **Capitana Sera Hale**, Teo, la bambina, i custodi | Sprite "fantasma" dedicati | Echo Memories |

**Valutazione** sulla pixel art generata da codice:
- è sufficiente e coerente per la versione web (verificata sul foglio di riepilogo `tools/artsheet.mjs` e negli screenshot di gioco);
- per una versione PC più ricca 📄 i ritratti illustrati possono sostituire quelli generati senza toccare le scene, perché `portraitUrl()` è l'unico punto d'accesso;
- la pipeline per asset illustrati è descritta in [CINEMATIC_SYSTEM.md](CINEMATIC_SYSTEM.md) ma **non è stata costruita**.

## 5. Scene implementate ✅
Motore dichiarativo (`src/scenes/Director.ts`) e dati (`src/story/script.ts`). Dettagli in [CINEMATIC_SYSTEM.md](CINEMATIC_SYSTEM.md).

| # | Richiesta del brief | Id | Stato |
|---|---|---|---|
| 1 | Introduzione | `scene:prologue` | ✅ |
| 2 | Primo incontro con Lyra | `scene:lyra` | ✅ |
| 3 | Rovine della Crossing | `scene:ruins` | ✅ |
| 4 | Introduzione del Fractured Knight | `scene:knight` | ✅ breve (5 s) |
| 5 | Prima apparizione del Watcher | `scene:watcher.gap`, `scene:watcher.bridge` | ✅ |
| 6 | Ingresso nell'arena dell'Archivist | `scene:archive` | ✅ |
| 7 | Transizioni di fase | battute di Cavaliere e Archivist | ✅ come sottotitoli: il combattimento non si interrompe |
| 8 | Finale del capitolo | `scene:lastpage`, `scene:mend`, `scene:end` | ✅ |

Inoltre: `scene:rootbound` (risveglio del Sentinel), `scene:orren`, `scene:lyra.refuge`, `scene:orren.keys`, e il beat ambientale dell'Emberling che si ferma a guardare Ilo.

## 6. Dialoghi ✅
- **Finestra in basso**: ritratto nella lente d'ottone del Risonatore, targhetta del nome, testo progressivo, indicatore per continuare.
- **Avanzamento** con Invio, Spazio, E, J, clic o tocco: la prima pressione completa la riga, la seconda passa alla successiva.
- **Skip**: Esc o pulsante, con l'indicazione "già vista" quando vale. Lo skip non salta mai una scelta.
- **Scelte**: pulsanti, tasti `1`/`2` o tocco; vengono salvate subito.
- **Dialoghi condizionali**: Lyra e Orren dicono cose diverse secondo il punto della storia, le chiavi e la scelta finale. Le battute ripetibili sono brevi.
- **Testi**: 42 righe in 14 conversazioni (più 2 risposte alla scelta), 16 battute nelle 6 memorie, 9 battute ripetibili, e le battute riscritte di Wren, Ilse, Pip e Oda. Tutti definitivi per il Capitolo Uno, nessun segnaposto; nessuna riga supera i 140 caratteri (controllato da un test).
- **Inglese e italiano**: l'italiano è un adattamento, non una traduzione parola per parola. Verificato a 800×450: nessuna riga esce dal riquadro.

## 7. Echo Memories ✅
Sei memorie. Ognuna è un cristallo viola nel mondo: con E il Risonatore ricostruisce la scena (tinta viola, fantasmi tremolanti, sottotitoli), poi il cristallo resta spento.

| Id | Dove | Cosa mostra | Facoltativa |
|---|---|---|---|
| `mem:grove.lanterns` | Radura segreta della pietra incisa (serve Blink) | Due lanterne accese ogni sera | sì |
| `mem:grove.names` | Albero dei Nomi, dopo il Rootbound | Nascondino: *"Ilo, I see you!"* | parte da sola la prima volta |
| `mem:crossing.bell` | La campana | Il suono in anticipo, poi il silenzio | sì |
| `mem:crossing.chorus` | La lastra di cristallo | I Custodi discutono la Forgiatura | sì |
| `mem:crossing.bridge` | Il ponte, dopo il Cavaliere | Hale, Teo, la sciarpa, *"Keep it lit"* | parte da sola la prima volta |
| `mem:refuge.first` | Ai piedi del Cuore | Orren giovane accende il Cuore | sì |

Le memorie riusano il Director e il rendering esistente, senza un secondo sistema. Il Diario le raccoglie.

## 8. Boss narrativi
- **Rootbound Sentinel** ✅: breve risveglio prima dello scontro; dopo, la memoria dell'Albero dei Nomi rivela cosa proteggeva.
- **Fractured Knight** ✅:
  - prima del combattimento ripete l'affondo nel vuoto (*"Hold the line."*);
  - in fase 2: *"…no. That isn't how it ended."*;
  - dopo, la memoria del ponte e il Watcher;
  - l'IA aveva già gli schemi richiesti, e non l'ho toccata per non invalidare i test di equità: in fase 1 combo fissa di 3 fendenti alternati, in fase 2 combo da 4 e scatti "riavvolti".
- **The Archivist** ✅:
  - all'ingresso una scena breve;
  - una sola frase per fase (*"Every action leaves a consequence."*, *"You cannot restore what never was."*, *"Do you even remember who you were?"*), come sottotitolo, senza fermare l'azione;
  - dopo la sconfitta, Vael parla con la sua voce: motivazione comprensibile, nessuna assoluzione.

## 9. Finale del capitolo ✅
L'Ultima Pagina e la scelta (*Remember* / *Let it rest*). Conseguenze percepibili, tutte verificate:
- **nel Cuore**: si ricompone con una vena viola (Remember) o limpido (Let it rest);
- **nel Rifugio**: compare una lanterna della memoria col nome di Teo oppure il leggio sigillato;
- **nei dialoghi**: battute diverse di Lyra e Orren, e del Cuore descritto da Ilse;
- **nel Diario e nel testo finale**.

Poi:
- il titolo "Chapter One — The Forgotten Futures";
- il Watcher sul tetto dell'Archivio;
- *"Ilo — entry two: not yet written."*;
- l'annuncio delle Fractured Expeditions, che restano il contenuto post-capitolo.

## 10. Musica realmente prodotta 🟡
Tutta **sintetizzata in WebAudio** (nessun file, nessun campione), quindi **bozze, non una colonna sonora professionale**.
- ✅ Leitmotiv originale (*Echo motif*) con la sua "voce d'eco", ripreso in Main Theme, Grove, Crossing (con la seconda abbassata), Rifugio (in Fa), Archivist fase 3 e finale.
- ✅ Due tracce nuove: **Main Theme** (prologo) e **A Memory Remains** (memorie, Ultima Pagina, finale).
- ✅ **Archivist a tre livelli**: misterioso, poi percussivo, poi il tema principale trasformato. I cambi avvengono a inizio battuta e una morte riporta al livello di base.
- ✅ Audio dinamico (esplorazione, combattimento, boss) senza riavvii; la musica si interrompe nel momento della Frattura del prologo.
- ✅ Effetti nuovi: `bell`, `freeze`, `wind`, `memory`.
- ⛔ Nessuna persona ha valutato la musica all'ascolto.

## 11. Asset audio ancora necessari 📄
Specifiche complete per un compositore (strumentazione, durate, stem, loudness, diritti) in [SOUNDTRACK_PLAN.md](SOUNDTRACK_PLAN.md):
- arrangiamenti reali dei sei brani;
- stem sincronizzati per l'Archivist;
- stinger;
- **sound design non fatto**: passi su materiali diversi, fruscio dei tessuti, varianti degli attacchi.

Il doppiaggio non è previsto: il gioco usa sottotitoli.

## 12. Salvataggi ✅
**Salvataggio v4**: `save.story` contiene capitolo, scene viste, memorie, personaggi incontrati, scelte e ultima scoperta.

Migrazione da v3, testata:
- Echi, fusioni, chiavi, schegge e progressi restano intatti;
- chi aveva già iniziato **non** rivede il prologo, che resta disponibile dal menu;
- le scene dei boss già battuti risultano viste;
- le memorie dei boss già sconfitti restano trovabili come cristalli;
- chi aveva visto il vecchio finale ottiene solo la scelta, alla prossima vittoria sull'Archivist, senza rivedere tutto.

**Idempotenza**:
- gli effetti delle scene vengono applicati una volta sola;
- la scelta non si sovrascrive;
- la ricompensa dell'Archivist resta pagata una sola volta: verificato chiudendo la pagina durante l'Ultima Pagina (scenario 13).

Una pagina chiusa durante una scena la ripropone al ritorno; la scelta mancante viene richiesta al caricamento successivo. I dati ostili vengono scartati campo per campo.

## 13. Performance
| Voce | Fase 5 | Fase 6 |
|---|---|---|
| JS principale | 1.585,8 KB (448,3 KB gzip) | 1.653,9 KB (470,9 KB gzip) |
| Chunk del prologo | — | 6,7 KB (2,9 KB gzip), caricato a richiesta |
| File audio e immagini | 0 | 0 |

- Ritratti generati una volta e messi in cache.
- Durante le scene la simulazione è ferma: nessun costo di gioco in più.
- **Non misurato su hardware reale**: in questo ambiente il rendering è software, 8–30 FPS sotto carico.

## 14. Test
- **Test logici**: 122/122 (erano 116).
  - Nuovi in `tests/story.test.ts`: migrazione v3→v4, round trip e dati ostili, idempotenza, obiettivo principale dall'inizio alla fine, integrità di dialoghi e scene, memorie su terreno calpestabile.
  - Aggiornati i test sulla versione del salvataggio.
- **Typecheck** pulito; **build** riuscita; **italiano**: 736/736 stringhe.
- **Playwright narrativo** (`tools/e2e-story.mjs`, build di produzione): **11/11** scenari superati, 0 errori di console (dettaglio in [QA.md](QA.md)).
- **Regressione gameplay**:
  - `tools/e2e-p5.mjs`: 12/12;
  - `tools/dbg-run.mjs`: Hunt, Lost e Surge completate.
- **Revisione del codice** (skill code-review, livello high, `phase-5-done..phase-6`): 8 segnalazioni, tutte corrette (sezione 15).
- **Verifiche visive** controllate a schermo: foglio dei personaggi e dei ritratti, video del prologo con provino a 16 fotogrammi, scena di Lyra, memoria delle lanterne, memoria del ponte, scelta finale, titoli, Diario a 1216×684 e 800×450, dialogo in italiano a 800×450.

## 15. Bug trovati e corretti
| # | Bug | Correzione |
|---|---|---|
| 1 | La finestra di dialogo era coperta dalla banda nera inferiore | margine quando le bande sono attive |
| 2 | Due pulsanti Skip durante un dialogo; Invio "premeva" lo Skip appena aperto | Skip della scena nascosto durante i dialoghi, focus tolto |
| 3 | La classe `lens` collideva con quella dell'HUD | rinominata `talk-lens` |
| 4 | L'anello del Risonatore dell'HUD restava visibile durante il prologo | nascosto in modalità cinematica |
| 5 | Interagendo vicino a due oggetti vinceva sempre il primo della lista (il cartello copriva il cristallo) | a parità di distanza dal bordo vince il centro più vicino |
| 6 | La scena del Watcher poteva partire in mezzo al combattimento del prato | le scene di passaggio partono solo a combattimento finito e a prato ripulito |
| 7 | Lyra stava davanti a un lampione del Rifugio | spostata |
| 8 | Il fantasma della Capitana era lo sprite del boss, ingrandito e bianco | sprite dedicato |
| 9–16 | Revisione del codice: due Lyra nella prima scena della Crossing; il finale rivisto per intero dai salvataggi vecchi, con una riga di ricompensa non pagata; musica di fase 3 dopo una morte; una scena poteva partire sopra un menu e chiuderlo; una scena interrotta da un cambio d'area poteva toccare l'area nuova; "Rivedi il prologo" lasciava il gioco attivo durante il download, senza gestire l'errore; scorciatoia di debug in un test; un tipo di effetto incoerente | tutte corrette |

Strumenti di test: una sonda restava bloccata perché aspettava una promessa che si risolve solo dopo la scelta. Corretta.

## 16. Durata stimata della campagna
**Stima di progetto: 40–55 minuti per un nuovo giocatore**, sommando:
- Grove e Crossing (stima della Fase 4, 15–20 minuti);
- Rifugio e tre spedizioni per le chiavi;
- l'Archivist;
- circa 5–6 minuti di scene e dialoghi se letti per intero.

**Non è misurata su persone.** L'obiettivo del brief (30–45 minuti) va verificato con i playtest: se la misura risultasse più lunga per colpa delle spedizioni, la leva naturale è ridurre a due le chiavi necessarie, non accorciare la storia.

## 17. Playtest umani ancora necessari
Nessuno eseguito. Checklist narrativa pronta in [PLAYTEST_RESULTS.md](PLAYTEST_RESULTS.md), da aggiungere alla procedura esistente. Domande da chiarire:
- Si capisce la storia?
- Interessano i personaggi?
- Le cinematiche reggono?
- Il ritmo funziona, e quanti saltano le scene?
- La memoria del ponte emoziona?
- Che effetto fa la musica?
- Come arrivano i boss?
- C'è voglia di sapere cosa succede dopo?

## 18. Problemi aperti
1. **Validazione umana assente**: durata, comprensione, emozione, musica.
2. **Musica in bozza** (sezione 10) e sound design dei passi e dei tessuti non fatto.
3. **Prologo e CrazyGames**:
   - il primo `gameplayStart` arriva dopo il prologo, circa 23 s se non viene saltato;
   - CrazyGames misura la dimensione iniziale fino a quell'evento: il prologo pesa 6,7 KB, quindi la dimensione non è un problema;
   - va però osservato quanti giocatori lo saltano e se un prologo di 23 s pesa sulla conversione nel primo minuto;
   - la leva è già pronta: accorciarlo o renderlo disponibile solo dal menu.
4. **Scene come pausa del gameplay**: la documentazione CrazyGames non cita le cinematiche; considerarle una pausa (`gameplayStop`) è una mia deduzione dalla regola "every game break".
5. **Ritratti illustrati per la versione PC**: solo specificati.
6. **Il Rootbound** ha una scena d'ingresso minima (una frase e una scossa). Se i playtest lo trovano poco memorabile, va arricchita.
7. **Hardware reale**, Safari/iOS e anteprima del portale: non verificati, come nella Fase 5.
8. **Materiali dello store**: copertine e video della Fase 5 non mostrano ancora la storia (il prologo, Lyra, le Echo Memories). Prima della pubblicazione conviene rigirare almeno un video con `tools/video.mjs`.

## Fondamenta per la versione PC
- La storia vive in moduli senza Phaser (`src/story`, `src/sim/story.ts`).
- La piattaforma è isolata in `src/platform` (CrazyGames, persistenza).
- Campagna e spedizioni sono separate (`src/world/expedition`).
- Una versione Steam o itch.io può aggiungere un proprio adapter di piattaforma e un menu principale senza toccare scene, dialoghi o salvataggi.
- **Nessun codice specifico per Steam è stato aggiunto.**

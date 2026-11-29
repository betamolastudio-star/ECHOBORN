# ECHOBORN — Cinematic Expansion (Fase 7)

Le sette cinematiche richieste dal brief, più le scene brevi degli easter egg e dei segreti. Tutte sono **in-engine**:
- girano sul Director della Fase 6 (`src/scenes/Director.ts`), con mappe, sprite, camera, sottotitoli e audio sintetizzato;
- non usano nessun file video;
- i dati stanno in `src/story/script.ts`.

**Nuovi strumenti di regia** (Fase 7):
- `zoom`: zoom moderato della camera, sempre riportato a 1 alla fine;
- `stage`: effetti di palcoscenico in `src/scenes/stage.ts` e `src/render/SecretsView.ts`:
  - pioggia che si ferma a mezz'aria;
  - flash;
  - la gradazione dorata del mondo "che non si è rotto", con gli abitanti di oggi nascosti;
  - la frattura dello schermo;
  - finestre di memoria su altri luoghi;
  - Echi in orbita;
  - fasci di luce;
  - distorsione;
  - riflesso;
  - il Cuore che canta;
  - i passi dell'eroina;
- `emote`: piccole bolle `?`, `!`, `…`, `♪` sopra un attore o sopra Ilo;
- **nuovi attori**:
  - la silhouette dell'eroina (lo sprite dell'eroina tinto);
  - l'Archivist;
  - Bram;
  - gli abitanti;
  - il Risonatore antico.

**Garanzie comuni**, verificate in Playwright dove indicato:
- **Skip**: con Esc o col pulsante Skip, anche al tocco. Gli effetti narrativi (memorie, incontri, scoperte) si applicano **all'inizio**, una volta sola: saltare non li perde e rivedere non li duplica.
- **Ripristino**: alla fine o allo skip tornano camera, zoom, input e HUD. Gli effetti di scena vengono azzerati (resta solo la pioggia, che sfuma da sola), e torna la musica dell'area.
- **Combattimenti**: nessuna cinematica facoltativa parte durante un combattimento; aspetta la fine dello scontro.
- **Repliche**: tutte sono rivedibili dal Memory Archive (scheda *Replays*, anche dal Diario). La replica ricostruisce il luogo da una copia del salvataggio e non cambia nulla.
- **Testi**: sottotitoli in inglese e italiano. Nessuna riga supera i 140 caratteri, controllato da un test.

**Durate**:
- *di progetto*: somma dei passi, calcolata da `tools/phase7-stats.ts`;
- *misurata*: Playwright sulla build di produzione in questo ambiente, che usa rendering software (5-12 FPS) e quindi rallenta le scene. Su hardware reale ci si aspetta una durata vicina a quella di progetto; **non è misurata**.

| # | Id | Brief | Di progetto | Misurata | Stato |
|---|---|---|---|---|---|
| C1 | `scene:rain` | 15–25 s | 15,7 s | 21,2–23,6 s (intera) | ✅ |
| C2 | `mem:crossing.dinner` | 20–30 s | 18,7 s + apertura e chiusura della memoria | 37–38 s con la cattura dei fotogrammi (limite superiore) | ✅ |
| C3 | `scene:watcher.returns` | 10–20 s | 11,6 s | skip verificato | ✅ |
| C4 | `scene:regret` | 20–35 s | 13,4 s + 2 battute di Orren (≈ 20 s) | il dialogo finale aspetta il giocatore; scena intera verificata in Playwright | ✅ |
| C5 | `scene:archive.warning` | 15–25 s | 17,2 s | 20,9–21,6 s (intera) | ✅ |
| C6 | `scene:ninth` | 25–40 s | 31,8 s (era 25 s prima delle due finestre) | circa 30 s reali nell'ultima sequenza di fotogrammi | ✅ |
| C7 | `scene:remembered` | 20–35 s | 21 s | 29,4 s (intera) | ✅ |

---

## C1 — The Memory of Rain
- **Trigger**: la prima volta che si entra nella pozza tranquilla della Grove (la radura di sosta prima del Bosco delle Radici), dopo la conca, fuori da un combattimento. Una volta sola; poi è nell'Archivio.
- **Personaggi**: Ilo; una piccola figura indistinta con una lanterna (è Bram, ma la scena non lo dice).
- **Regia e inquadrature**:
  1. bande nere, la musica si ferma (*silence*), panoramica sulla pozza;
  2. la pioggia comincia: gocce in schermo e spruzzi sul terreno, con il suono dell'acqua;
  3. leggero zoom in avanti (1,12);
  4. **le gocce si fermano a mezz'aria**: diventano puntini viola, suono "freeze";
  5. la figura entra da sinistra, attraversa la radura e **si ferma a guardare** verso Ilo (posa dedicata, con la lanterna alzata);
  6. Ilo reagisce con `…`, la figura riparte e svanisce;
  7. la pioggia riprende, lo zoom torna a 1, la camera ritorna su Ilo.
- **Audio**: la musica resta in silenzio finché la pioggia sfuma, circa 10 s dopo la scena: «la musica lascia spazio al suono dell'acqua». Poi torna il tema della Grove.
- **Testi**: nessuna battuta. Scoperta nel Diario: «Nella Grove la pioggia si è fermata a mezz'aria mentre una piccola figura con una lanterna attraversava la pozza».
- **Skip**: sempre. Se si salta prima dell'arrivo della pioggia, la musica dell'area torna subito (corretto dopo la revisione del codice).
- **Verifica**: Playwright (entrata a piedi, fine, controllo restituito, zoom 1, la pioggia smette); filmstrip a 9 fotogrammi controllato a vista (gocce sospese, figura, bolla).

## C2 — The Last Dinner
- **Trigger**: il cristallo sulla tavola della casa in rovina, a est della piazza d'arrivo. È una Echo Memory: tinta viola, cartiglio, fantasmi. Si può rivedere toccando di nuovo il cristallo.
- **Personaggi**: una madre, un padre, un bambino. Sono fantasmi in **tinta calda**, un ricordo di casa, che si stacca dal viola del Risonatore: con la tinta viola standard la famiglia si leggeva male, e il problema è emerso dai fotogrammi.
- **Regia**:
  1. un fascio di luce dalla finestra viola;
  2. il bambino corre dalla porta al suo posto e ride (`♪`);
  3. lento zoom in avanti (1,15);
  4. la madre si china verso di lui;
  5. il padre posa la tazza: la tazza sospesa sul tavolo si appoggia davvero, con un tintinnio;
  6. un momento qualunque: luce, silenzio; il bambino ride ancora;
  7. **il tempo si spezza**: suono "freeze", flash lilla, tremolio;
  8. le figure svaniscono di colpo, lo zoom torna indietro e restano solo la tavola e il silenzio.
- **Testi**: **nessuna battuta**, come chiede il brief. L'emozione è affidata a immagini e suono.
- **Esito**: la tazza diventa la Lost Relic *Chipped Cup*; segreto *The Frozen Dinner*; nota nel Diario.
- **Verifica**: Playwright con input reali (E sul cristallo, memoria, reliquia, segreto).

## C3 — The Watcher Returns
- **Trigger**: la prima volta che si arriva sul belvedere oltre il Ponte Spezzato (dopo averlo trattenuto con Richiamo e poi Ancora). La zona copre tutta l'isola: corretto dopo un test, perché chi scendeva sul lato sinistro del ponte non la attivava.
- **Personaggi**: Ilo, l'Osservatore, la silhouette di Ilo.
- **Regia**:
  1. dal belvedere la camera attraversa il vuoto fino al ponte d'arrivo, lontano, dove sta l'Osservatore;
  2. zoom 1,25 per inquadrarlo; alza la mano (la sua posa);
  3. ritorno su Ilo, che fa un passo verso il bordo (`heroTo`) con un `!`;
  4. di nuovo sul ponte: una distorsione lo attraversa (scintille, anello, flash viola) e l'Osservatore svanisce;
  5. **per mezzo secondo, al suo posto, c'è la sagoma di Ilo** (sprite dell'eroina in viola scuro), poi niente.
- **Testi**: nessuno. Scoperta: «L'Osservatore era sul ponte d'arrivo. Quando è svanito, per un attimo al suo posto c'era la tua sagoma».
- **Canone**: quarta apparizione, **facoltativa**, aggiunta alla Story Bible.
- **Verifica**: Playwright (arrivo a piedi, skip immediato, camera, zoom e input ripristinati); fotogramma controllato a vista.

## C4 — Orren's Regret
- **Trigger**: aprire il cassetto chiuso della scrivania di Orren dopo la sua confessione (le tre chiavi).
- **Personaggi**: un Orren più giovane (fantasma), il grande anello del Coro (Risonatore antico); nel presente, Orren.
- **Regia**:
  1. tinta di memoria, cartiglio *Orren's Regret*;
  2. il giovane Orren lavora all'anello: colpi di martello con scintille, poi «Piano. Il nucleo prende un futuro intero. Piano…»;
  3. il nucleo ronza, leggero zoom;
  4. **un cristallo si spezza** (schegge, anello, tremolio);
  5. Orren cerca disperatamente di tenerlo insieme, da un lato e poi dall'altro («No. No, non ancora. Tieni—»); una seconda crepa;
  6. flash bianco: **il ricordo si interrompe prima delle conseguenze**;
  7. nel presente Orren dice due battute: «Allora il cassetto te l'ha detto. Quella notte disegnai due anelli.» / «Ricordo di averne finito uno. L'altro ce l'hai al dito.»
- **Esito**: Lost Relic *Unfinished Blueprint*; segreto *Orren's Locked Drawer*; Echo Memory nel Diario.
- **Verifica**: Playwright con input reali (E sulla scrivania, memoria, dialogo letto con Invio, reliquia, musica del Rifugio ripristinata).

## C5 — The Archivist's Warning
- **Trigger**: il primo ingresso nelle Stacks dell'Archivist, prima dell'arena. Poi, nell'arena, la scena della Fase 6 (`scene:archive`) e il combattimento, invariati.
- **Personaggi**: la voce dell'Archivist, poi l'Archivist che appare lentamente.
- **Regia**:
  1. dal ponte d'arrivo la camera sale sopra la biblioteca sospesa, con zoom largo (0,85);
  2. nel vuoto galleggiano frammenti di epoche diverse: una lanterna della Grove, un orologio della Crossing, una sedia della cena, una tazza, libri, una pietra;
  3. la voce: «Ogni pagina qui era una vita che qualcuno ha scelto di conservare»;
  4. l'Archivist appare lentamente al centro, zoom in avanti (1,15): «Torna a casa, Echoborn. Certi futuri è meglio non leggerli.»;
  5. svanisce, la camera torna su Ilo.
- **Testi**: due battute brevi, coerenti con la Story Bible (Vael vuole impedire una seconda Forgiatura e non ha un lungo monologo).
- **Verifica**: Playwright (parte al primo ingresso, finisce, controllo restituito); la suite della Fase 6 è stata aggiornata per camminare nell'arena dopo l'avvertimento e passa 11/11.

## C6 — The Ninth Echo
- **Trigger**: toccare il Risonatore antico nella Camera Dimenticata, aperta dai tre indizi. Si ripete solo dall'Archivio; il Risonatore poi «ronza piano».
- **Personaggi**, nel mondo alternativo, tutti a colori pieni e non fantasmi: Lyra e Teo insieme, la Capitana, Bram, custodi, abitanti.
- **Regia**:
  1. silenzio, zoom sul Risonatore antico, **flash bianco lungo**;
  2. taglio sulla piazza del Rifugio in una **luce dorata**: è un mondo senza Frattura. Il Cuore è intero e luminoso, gli abitanti di oggi sono assenti, parte il tema principale;
  3. panoramica lenta: Lyra a Teo: «Teo! Sei di nuovo in ritardo.» (Teo `♪`);
  4. il Cuore canta (luci viola, anelli, accordi del motivo); Bram e la Capitana si avvicinano;
  5. seconda inquadratura: la collina dell'Archivio, con i custodi, cioè l'Archivio di nuovo con i suoi lettori;
  6. *(seconda ondata)* due **finestre di memoria** su luoghi conosciuti, completamente diversi:
     - **la Crossing intera**: il vuoto torna fiume sotto i ponti, con la gente che attraversa (*«Sette ponti sul fiume, e nessuno che cade.»*);
     - **Hollowmere viva**: la piazza in rovina della Grove con le case, le lanterne accese, i bambini e un custode;
  7. **lo schermo si incrina** (linee bianche, suono di cancellazione, tremolio): le figure svaniscono, la luce dorata si spegne in un flash viola;
  8. ritorno nella camera e la frase: ***"The ninth was never lost. It was never allowed to exist."***
- **Esito**: Lost Relic unica *The Ninth Chord*, sciarpa *Ninth*, mistero *The Ninth Echo* nell'Archivio, scoperta nel Diario.
- **Limite onesto**: il «mondo alternativo» è il Rifugio trasformato (luce, persone, Cuore, abitanti assenti), più due finestre circolari sulla Crossing e sulla Grove. Le altre aree non vengono ricostruite a schermo intero: è la scelta che rende la scena possibile in-engine senza video.
- **Verifica**: Playwright con indizi da fixture (apertura del sigillo, ingresso a piedi, visione, ricompense, nessuna ripetizione al ricaricamento); fotogramma controllato a vista.

## C7 — A World Remembered
- **Trigger**: entrando nel Rifugio dopo il finale del Capitolo Uno con almeno 10 Echo Memories recuperate. Una volta sola, poi è nell'Archivio.
- **Personaggi**: Ilo e i suoi Echi.
- **Regia**:
  1. Ilo davanti al Cuore, parte il tema principale;
  2. tre **finestre di memoria**: vedute circolari dipinte al momento dei luoghi veri (terreno e chiome della mappa, più gli sprite), con una didascalia in sottotitolo. **Mostrano i cambiamenti fatti dal giocatore**:
     - l'Albero Cavo, con la lanterna accesa se l'hai accesa;
     - l'Orologio che Non Si Muove: se l'hai riparato, un alone dorato e la didascalia «Le sue lancette si muovono di nuovo» (la finestra è un'immagine fissa);
     - il ponte dello Stagno Silenzioso, se l'hai trattenuto (altrimenti la Cena Sospesa);
  3. gli Echi posseduti **orbitano** intorno a Ilo, in un anello largo che la lascia visibile;
  4. **la camera si allontana lentamente** (zoom fino a 0,72);
  5. titolo *A World Remembered*.
- **Verifica**: Playwright (le finestre, l'orbita, nessun residuo alla fine); filmstrip controllato a vista. Due difetti trovati così e corretti: la didascalia copriva l'immagine; il bosco nel ritaglio era un riquadro scuro, ora con le chiome.

---

## Scene brevi (easter egg e segreti)
| Id | Durata di progetto | Cosa succede |
|---|---|---|
| `scene:mushrooms` | 7,6 s | I funghi ballano sincronizzati su un motivetto pentatonico; Ilo `♪` |
| `scene:guardian` | 8 s | Il guardiano si sveglia, si guarda intorno, starnutisce foglie (tremolio), torna a dormire |
| `scene:reflection` | 7,6 s | Lo specchio mostra un'altra Ilo che alza la mano prima di lei; zoom 1,35 |
| `scene:melody` | 9,8 s | Il Cuore canta il motivo, gli abitanti si voltano; Pip esulta |
| `scene:seal` | 4,2 s | Il Sigillo dei Nove si apre, con il rumore della pietra |
| `scene:clock` | 5,9 s | L'orologio riparte per qualche secondo, rintocca, la porta murata si apre |
| `scene:vista` | 15,8 s | Panoramica facoltativa delle rovine dal belvedere (il cannocchiale), ripetibile |

## Echo Memories nuove (Fase 7)
*The Boy in the Tree*, *The Explorer*, *The Last Dinner*, *The Ninth Hour*, *Before the Watch*, *The Ninth Line*, *The Grand Council*, *Orren's Regret*. Durate di progetto da 10 a 14 s. Dettagli in [WORLD_SECRETS.md](WORLD_SECRETS.md).

## Cosa non è stato fatto
- **Doppiaggio**: nessuno, per scelta dalla Fase 6: tutto è sottotitolato.
- **Musica**: è un insieme di bozze sintetizzate in WebAudio. Nessun compositore ha arrangiato i nuovi momenti musicali: la danza dei funghi, il canto del Cuore, la nota della cantante, la melodia lontana del Sigillo.
- **Hardware reale**: le durate e la fluidità non sono misurate su hardware reale.

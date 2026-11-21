# QA — Fase 3 (Echo Forging 2.0, Shattered Crossing, mini-boss)

Data: 2026-11-19. Build: Phaser 3.90.0, Vite 8.3.8, TypeScript 5.9.3. Branch `phase-3`; baseline della Fase 2 nel commit `6d0bccc`.

I risultati tecnici (questo documento) vanno tenuti separati dalla valutazione del divertimento, che richiede playtest umani (checklist in fondo).

## 1. Test logici — `npm test`: 67/67 superati
| File | Copertura |
|---|---|
| `tests/sim.test.ts` (Fase 1–2, 21 test) | Mappa della Grove, registratore temporale, regole delle fusioni, Blink sulle crepe, Mirror che colpisce e preme piastre, determinismo, rovi, masso, piastre, salvataggi, morte e respawn, input durante l'hit-stop, drop garantiti, lanterne |
| `tests/echo2.test.ts` (16 test) | Vedi sotto |
| `tests/phase3.test.ts` (30 test) | Vedi sotto |

`tests/echo2.test.ts` verifica:
- 8 Echi e 56 fusioni, tutte con nome scritto a mano e unico;
- ogni fusione ha effetto nello scenario standard;
- **invertire l'ordine cambia sempre il comportamento**, e le 56 firme sono tutte distinte;
- bilanciamento: danno per risonanza ≤ 4 volte la mediana; esistono fusioni forti in controllo, mobilità e difesa;
- override di coppia ≤ 10;
- Briar Gate è diverso da Razor Departure;
- i muri di Thorn bloccano i nemici (che possono sempre uscirne) e fermano le bombe;
- Anchor radica i nemici leggeri e rallenta solo quelli pesanti;
- Orbit intercetta le bombe e sparisce se il giocatore cade;
- il disco di Recall ripercorre esattamente la sua traccia;
- i limiti di entità reggono allo spam;
- casi limite: bersaglio rimosso, Mirror senza dati, movimento dopo la morte;
- determinismo con gli 8 Echi.

`tests/phase3.test.ts` verifica:
- **Percorribilità di Crossing**: gli Echi sbloccano il percorso esattamente dove previsto.
- **Enigmi**:
  - Anchor: la campata diventa ponte e non sparisce mai sotto il giocatore; se incatenata disallineata si ferma ma riprende a muoversi, senza blocchi.
  - Recall: il ponte crolla all'avvicinarsi e torna con il disco.
  - Thorn: le due prese aprono il giardino, mentre Mirror da solo non basta.
  - La leva apre la scorciatoia.
- **Aree e salvataggi**: uscite d'area in entrambe le direzioni; **migrazione v1 → v2** di un salvataggio della Fase 2 senza perdite; round trip del salvataggio v2.
- **Potenziamenti**: Heartwood, Sigil e Bloom.
- **IA dei nuovi nemici**:
  - Phasemoth: ricompare esattamente sul segno e poi si posa vulnerabile.
  - Warden: si sintonizza dopo 3 colpi della stessa famiglia; la lama non viene mai resistita e la sintonia svanisce.
  - Sentinel: preavvisa, il raggio viene bloccato da un muro di Thorn, poi entra in sfiato.
  - Gli shard vengono intercettati da Orbit e respinti da Pulse.
  - Ogni attacco nemico ha un preavviso.
- **Mini-boss**:
  - Rootbound: esaurimento dopo Overgrowth, stordimento con la resina, sconfitta e ricompense.
  - Knight: seconda fase con Echo Rewind, sconfitta e ricompensa.
  - Le arene si chiudono e si riaprono dopo una caduta.
- **Equità (giocatore "oracolo" a reazione istantanea)**:
  - batte il Rootbound in circa 53 s subendo 1 danno;
  - batte il Knight in circa 56 s subendo 2 danni;
  - quindi ogni colpo dei boss è evitabile.
- **Regressioni della code review**:
  - il baccello di resina non ferisce il giocatore;
  - le ricompense dei boss non raccolte tornano al caricamento;
  - un Echo caduto sopra il vuoto finisce su terreno calpestabile;
  - la catena di Anchor ha la velocità configurata;
  - il tetto totale delle entità non cancella i preavvisi nemici.

## 2. Playthrough automatico nel browser — `tools/e2e-full.mjs`
Bot con tastiera e mouse reali, Chrome headless con rendering software (circa 30 FPS), build di produzione. Il bot cambia gli Echi tramite il vero Codex dell'interfaccia.

Risultati dell'ultimo run completo: vedi [PHASE3_REPORT.md](PHASE3_REPORT.md), sezione 4.

Cosa **non** dimostra il bot:
- che il gioco sia divertente;
- la difficoltà reale dei boss per un umano. Il bot ha 50–100 ms di latenza per ciclo e perde spesso contro il Knight; l'equità è dimostrata dai test con l'oracolo, la difficoltà va misurata con persone.

Le vittorie sui boss ottenute con l'assistenza QA (vita del boss portata a 1) sono riportate a parte e non contano come vittorie del bot.

## 3. Verifiche visive (screenshot analizzati)
| Scena | Esito |
|---|---|
| Arrivo in Shattered Crossing | Vuoto stellato con nebulose, isole con pareti di roccia 2.5D, cristalli, frammenti fluttuanti, nebbia |
| Sentinel Court | Preavviso a ventaglio e linea dello Skitterling leggibili; muri in rovina come copertura |
| Campata incatenata | Campata allineata con le rune accese, pozzo gravitazionale, avviso di scoperta non invasivo |
| Rootbound e Knight | Barra del boss con il segno della seconda fase; baccelli di resina; liane del blocco organiche e animate |
| Codex 1216×684 | Matrice 8×8, coppie scoperte bicolori, dettaglio con costo e cooldown |
| Codex 821×462, 800×450 touch, 932×430 touch | Layout compatto a due colonne; toccare una cella equipaggia la coppia senza hover |

Difetti trovati e corretti con gli screenshot:
- l'erba alterata appariva a blocchi;
- il Codex usciva dallo schermo a 821×462;
- il sentiero di terra stonava su un'isola di pietra;
- le chiazze verdi della Grove comparivano in Crossing.

## 4. Revisione del codice (skill code-review, livello high, diff `master...phase-3`)
10 segnalazioni, tutte verificate e corrette, con test di regressione dove applicabile:
1. Il baccello di resina feriva il giocatore per 10 danni, cioè la morte istantanea.
2. Le ricompense dei boss andavano perse con un ricaricamento.
3. Il drop di un Phasemoth sopra il vuoto era irraggiungibile.
4. Il masso, dopo essere stato richiamato a mano, poteva tornare verso una posizione obsoleta.
5. Il tetto totale delle entità poteva cancellare i preavvisi nemici o il doppio di Mirror.
6. La catena di Anchor era più veloce del 26%.
7. Gli HP base erano scritti a mano nei potenziamenti.
8. Le zone bloccanti venivano ricalcolate a ogni passo: ora la lista è in cache per tick.
9. Un helper era duplicato.
10. C'era codice morto.

## 5. Bug trovati da playthrough e sonde, corretti
- Il bot ha rivelato che inseguire un Phasemoth faceva partire anche la Sentinel Court: l'area d'attivazione della Court è stata ridotta.
- Dopo una morte contro il Knight si ripartiva prima del ponte crollato: la lanterna è stata spostata sul percorso e ne è stata aggiunta una fuori dall'arena del Knight.
- La crepa verso l'isola della Star Chart richiedeva un salto al limite: ora è di 2 tile, con margine.
- Knight: le sciabolate successive si riallineavano completamente e spostarsi di lato non serviva. Ora possono ruotare al massimo di circa 35°, il preavviso è di 0,6 s e dopo la combinazione c'è una finestra di vulnerabilità.
- Un residuo in virgola mobile delle invulnerabilità (`2e-17`) faceva ignorare un colpo.
- I pericoli che feriscono i nemici saltavano il colpo in un caso limite di tempo.
- **Softlock dopo una morte nella Hollow** (trovato dal playthrough finale): il checkpoint della lanterna (34,22) cadeva dentro la lapide solida sottostante e il giocatore rinasceva bloccato. Ora ogni lanterna registra un punto libero e `respawn` sposta su terreno libero anche i checkpoint dei salvataggi vecchi. Due test coprono tutte le lanterne di Grove e Crossing.
- Lato bot (non bug del gioco): nell'enigma delle piastre la latenza di Playwright (letture di pagina che a volte durano secondi con il rendering software) faceva uscire la sosta su A dalla finestra di 4 s del Mirror, oppure faceva superare la piastra B. Ora il bot scopre prima la fusione in un punto sicuro, sta fermo su A per più di 4 s, lancia il Mirror stando su A e attraversa B mentre il doppio tiene premuta A: una soluzione legittima, che non richiede una fermata precisa. Un passo di combattimento passa solo quando l'incontro è davvero concluso, non appena l'Echo è in mano.

## 6. Non verificato / limiti
- **Prestazioni su hardware reale**: GPU, smartphone, Chromebook 4 GB. Nei test gira con rendering software, intorno ai 30 FPS. Il numero di particelle, effetti transitori e entità è limitato.
- Safari/iOS ed Edge.
- SDK CrazyGames nell'ambiente `crazygames` reale.
- Audio ascoltato da una persona: la musica di Crossing e lo strato dei boss sono generati ma non valutati a orecchio.
- **Difficoltà umana dei boss** e **durata reale della sessione**: richiedono playtest.

## 7. Checklist per tester umani (20–25 min, registrare lo schermo)
1. Entro 10 secondi sai dove andare?
2. Hai capito che l'ordine dei due Echi cambia il potere? Hai usato `Q` o la matrice del Codex di tua iniziativa?
3. Quante fusioni hai provato? Quale ti ha sorpreso? Quale ti è sembrata inutile?
4. Le scoperte durante i combattimenti erano chiare senza interromperti?
5. Phasemoth: hai capito l'anello dove ricompare? Warden: hai capito perché a un certo punto non subiva più danni? Sentinel: hai usato coperture o muri di Thorn?
6. Rootbound (opzionale): l'hai trovato? Quanti tentativi? Hai usato i baccelli di resina?
7. Campata alla deriva: hai capito che andava incatenata quando si allinea? Quanto tempo ci hai messo?
8. Ponte crollato: hai capito che andava richiamato con Recall?
9. Fractured Knight: tentativi, durata della vittoria, colpi che ti sono sembrati ingiusti.
10. Hai trovato il giardino delle radici e l'isola della Star Chart?
11. Momenti di confusione o inattività: a che minuto e dove?
12. Su mobile: il Codex è usabile? I pulsanti sono comodi?

## 8. Dati di sessione (locali, nessun dato personale)
In console: `copy(echobornTelemetry.export())`.

Pietre miliari raccolte:
- `firstNewEcho`, `firstAdvancedFusion`;
- `crossingEnter`;
- `anchorPuzzle`, `recallPuzzle`;
- `rootboundPhase2`, `rootboundDefeated`, `knightPhase2`, `knightDefeated`, `crossingComplete`;
- `codexOpened`.

Restano anche i dati della Fase 2: tempi alle prime azioni, morti, fusioni provate, tempo nei menu e ultimo obiettivo, che indica il punto di abbandono.

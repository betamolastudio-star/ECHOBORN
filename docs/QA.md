# QA — Fase 4 (Rifugio, spedizioni, Echo Residue, Archivist)

Data: 2026-11-21. Build: Phaser 3.90.0, Vite 8, TypeScript 5.9. Branch `phase-4`; il punto di partenza è il tag `phase-3-done`.

I risultati tecnici (questo documento) vanno tenuti separati dalla valutazione del divertimento e della difficoltà, che richiedono playtest umani (checklist in fondo).

## 1. Test logici — `npm test`: 105/105 superati
| File | Test | Copertura |
|---|---|---|
| `tests/sim.test.ts` | 21 | Fasi 1–2: Grove, registratore temporale, fusioni, determinismo, salvataggi |
| `tests/echo2.test.ts` | 16 | Echo Forging 2.0 |
| `tests/phase3.test.ts` | 30 | Crossing, nemici, mini-boss con oracolo di equità, checkpoint |
| `tests/phase4.test.ts` | 12 | Vedi sotto |
| `tests/expedition.test.ts` | 6 | Vedi sotto |
| `tests/residue.test.ts` | 14 | Vedi sotto |
| `tests/archivist.test.ts` | 6 | Vedi sotto |

`tests/phase4.test.ts` copre:
- salvataggi v3: migrazione da v2, round trip completo, campi danneggiati o ostili;
- sblocchi: costi, prerequisiti, nessun doppio addebito;
- ricompense idempotenti: doppio evento, ricarica, Daily una volta al giorno;
- run fallite e abbandonate senza ricompense; Stacks che si aprono con tre chiavi;
- seed della Daily Fracture;
- localizzazione: fallback inglese, segnaposto, ordine di priorità della lingua, copertura del 100% del catalogo italiano (574 stringhe, segnaposto identici).

`tests/expedition.test.ts` copre:
- template delle stanze validi;
- 75 spedizioni generate (3 modalità × 25 seed), tutte completabili: porte, spawn, altari, frammenti e portale raggiungibili;
- seed deterministici; varietà di almeno 20 combinazioni su 30, entrambi gli ambienti, ramo rischioso su entrambi i lati;
- modalità realmente diverse;
- la stanza si blocca all'ingresso e il bivio chiude l'altro ramo;
- Echo Surge non tocca gli Echi del salvataggio.

`tests/residue.test.ts` copre:
- Rift: teletrasporto, usato anche dai nemici;
- Cinder che brucia; esplosione con Pulse; fissaggio con Anchor e prese della cripta;
- trasporto con Recall; Node che potenzia;
- limite di 4 (6 con Weaver); assenza di residui nella Grove;
- modificatori di run; tratti degli élite; manichini;
- regressioni della code review.

`tests/archivist.test.ts` copre:
- registrazione e replica telegrafata;
- **Echo Backlash** (la replica che colpisce il sigillo ferisce il boss);
- finestra dopo una schivata perfetta;
- fase 3: copia temporale, interruzione della Cancellazione, nicchie sicure;
- Stacks: blocco dell'arena e reset pulito dopo una caduta;
- **oracolo di equità**: un giocatore a reazione perfetta vince in circa 78 s subendo 1 danno, usando il contraccolpo 3 volte.

Typecheck `tsc --noEmit`: pulito. Build di produzione: riuscita.

## 2. Verifiche nel browser (Playwright, Chrome con rendering software, circa 30 FPS)
**Completamento delle spedizioni** — `tools/dbg-run.mjs`. Attraversa ogni stanza della build reale; i nemici vengono sconfitti tramite l'handle di debug, quindi non è un test di abilità.

| Modalità | Esito |
|---|---|
| Fracture Hunt | completata: altare (modificatore scelto), portale, risultati, +53 schegge, Chiave della Memoria |
| Lost Memories | completata: cripta risolta con i residui fissati, portale, risultati, chiave, sfida Intatto |
| Echo Surge | completata: coppia in prestito, altare dell'impeto, risultati, chiave |

**Playthrough della Fase 4 col bot** — `tools/e2e-p4.mjs`, da un salvataggio post-Crossing, input reali da tastiera, mouse e interfaccia. Risultati dell'ultimo run (prima della correzione del manichino):
- Guglia → Rifugio: OK. Forgia (Codex intitolato "The Forge"): OK.
- **Fracture Hunt**: il bot da solo muore nella prima stanza. Rigiocata con l'**assist QA dichiarato** (nemici a 1 HP, salute del bot ricaricata): completata, +53 schegge, chiave.
- Ricaricamento della pagina: area, schegge, sblocchi, chiavi e storico delle run conservati.
- **Lost Memories: completata dal bot senza assist nei combattimenti.** La cripta ha richiesto l'assist (la sequenza Ember→Anchor del bot non è andata a segno).
- **Archivist**: il bot ha attivato l'Echo Backlash e ha raggiunto le fasi 2 e 3, ma non ha vinto in 3 tentativi. Vittoria con l'assist dichiarato; poi pagine del finale, ricomposizione del Cuore, Challenge Mode sbloccata e una spedizione Fractured avviata.
- 0 errori di console.
- Una chiave è stata concessa via QA perché lo script non ha acquistato lo sblocco di Echo Surge (problema dello script, corretto); Echo Surge è verificata con `dbg-run`.

**Playthrough completo da partita nuova** — `tools/e2e-full.mjs` (Grove → Crossing → Rifugio → spedizioni → Archivist → Challenge): **non completato in questa fase**, per il carico della macchina e le interruzioni di sessione. Dettagli in [PHASE4_REPORT.md](PHASE4_REPORT.md), sezione 4.

## 3. Verifiche visive (screenshot analizzati)
| Scena | Esito |
|---|---|
| Rifugio | Piazza in ciottoli caldi (prima era un lastricato grigio troppo duro: corretto), Cristallo del Cuore con incrinature e alone, case 2.5D con finestre illuminate, abitanti animati |
| Forgia, Tavolo, Cuore, Archivio | Leggibili a 1216×684 e 821×462; il Cuore scorre in verticale negli iframe bassi; i pulsanti disabilitati ora si distinguono (prima sembravano attivi: corretto) |
| Spedizioni | Verdant Ruins (bosco) e Shattered Isles (isole sul vuoto); altare con due scelte; risultati con le righe delle ricompense |
| Archivist | Prima la sagoma era troppo scura sul pavimento: schiarita e con un alone. Spazzata telegrafata in rosso, REC sul giocatore, sigillo dorato |
| Stacks | I marcatori lasciavano chiazze d'erba sul ponte di pietra: corretto posizionando gli oggetti nel codice |
| Italiano | Tavolo, Codex e HUD in spedizione verificati con `?lang=it` |

## 4. Revisione del codice (skill code-review, livello high, `phase-3-done..phase-4`)
10 segnalazioni, tutte corrette, con test di regressione dove applicabile:
1. P o Tab chiudevano la schermata dei risultati e lasciavano il giocatore bloccato nella spedizione finita. Ora le finestre "da rispondere" ignorano pausa e Codex.
2. Gli Skitterling generati da un élite "Splitting" non appartenevano all'incontro: la stanza si sbloccava con nemici ancora vivi. Ora vengono adottati dall'incontro.
3. In Echo Surge il Codex scriveva la coppia in prestito nel salvataggio: si poteva tenere un Echo mai ottenuto.
4. La ricomposizione del Cuore nel finale partiva già completa.
5. Cambiare lingua durante una spedizione ricaricava la pagina e abbandonava la run. Ora la lingua si applica al rientro nel Rifugio.
6. La sfida "Twofold" ignorava la fusione del colpo finale.
7. Il campo d'allenamento comprato non compariva fino al rientro nel Rifugio.
8. Una Daily Fracture finita dopo mezzanotte veniva contata sul giorno sbagliato.
9. Gli Skitterling dello sparring restavano vivi dopo una caduta.
10. Il quarto modificatore veniva scartato in silenzio. Ora sostituisce il più vecchio, con un avviso.

## 5. Bug trovati e corretti (oltre alla code review)
- **Boss e manichini bloccati nello stato `spawn`**: chi non chiama `enter()` in `onSpawned` non esce mai dallo stato iniziale. L'Archivist restava fermo (trovato dai test); il manichino mobile non si muoveva (trovato dal playthrough). Entrambi corretti e testati.
- **Archivist, fase 2**: la raffica lanciata durante una registrazione cambiava stato e interrompeva la registrazione per sempre (trovato dall'oracolo).
- **Archivist**: più contraccolpi nella stessa replica facevano durare lo scontro 26 s. Ora è uno per replica, con gli HP portati a 260.
- **Archivist**: la registrazione durava quanto la finestra del registratore, quindi un'azione del primo tick poteva non essere replicata (3,8 s invece di 4).
- Rifugio: dal ritorno di una spedizione si appariva fuori portata dal Tavolo; il Tavolo e il Cuore avevano un'area d'interazione troppo stretta.
- Lato QA: la porta 4173 era occupata da un'altra applicazione e un run lungo si è bloccato ricaricando la pagina sull'app sbagliata. Ora i run usano la porta 4180.

## 6. Non verificato / limiti
- **Prestazioni su hardware reale** (GPU, smartphone, Chromebook): i test girano a circa 30 FPS con rendering software.
- **Difficoltà umana**:
  - delle spedizioni: il bot muore nelle stanze affollate, un umano potrebbe trovarle più facili o più difficili;
  - dell'Archivist: l'oracolo dice "equo", non "facile".
- **Durata reale delle sessioni e retention**: nessun dato di giocatori reali.
- Audio: i nuovi temi (Rifugio, spedizione, Archivist) sono generati ma non sono stati ascoltati da una persona.
- Safari/iOS ed Edge; SDK nell'ambiente CrazyGames reale.

## 7. Checklist per tester umani (25–30 min, registrare lo schermo)
1. Partita nuova: annotare quando si muove, combatte e ottiene il primo Echo (atteso entro 60 s).
2. Completare Grove e Crossing: segnalare ogni momento di confusione.
3. Salire la Guglia: è chiaro cosa fare nel Rifugio? Quale struttura si visita per prima?
4. Provare una fusione sui manichini della Forgia.
5. Fare una Fracture Hunt: annotare il tempo, le morti, se si è capito il bivio e cosa si è scelto all'altare.
6. Alla fine della spedizione: c'è voglia di farne un'altra? Perché?
7. Comprare qualcosa al Cuore.
8. Fare Lost Memories: si capiscono il residuo e la cripta senza aiuto esterno?
9. Archivist: si capisce che registra? Qualcuno scopre da solo il contraccolpo sul sigillo? Annotare tentativi e tempo.
10. Cambiare lingua nelle impostazioni.
11. Valutare da 1 a 5 il divertimento, la chiarezza, la difficoltà e la voglia di continuare.

## 8. Dati di sessione (locali, nessun dato personale)
`DevTelemetry` registra:
- pietre miliari e tempi;
- tempo di gioco attivo e tempo nei menu;
- spedizioni iniziate, completate e fallite, con la durata;
- fusioni usate; morti e ritentativi; boss sconfitti;
- il **punto d'uscita**, cioè area e obiettivo quando la pagina viene nascosta o chiusa.

Esportazione da console: `echobornTelemetry.export()`. Nessun dato viene inviato a server.

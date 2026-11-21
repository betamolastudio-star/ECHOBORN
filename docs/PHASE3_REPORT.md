# ECHOBORN — Report della Fase 3

Branch `phase-3` (commit locali, nessun push). Il punto di ripristino della Fase 2 è il commit `6d0bccc` su `master`.

## 1. Funzionalità completate (giocabili, non solo nel codice)
**Echo Forging 2.0**
- **4 nuovi Echi**: Thorn (muri di spine), Anchor (catena che radica), Orbit (nuclei che colpiscono e intercettano), Recall (disco che ripercorre la propria traiettoria).
- **56 fusioni ordinate**, ognuna con nome e descrizione scritti a mano e un comportamento distinto, misurato e testato.
- Le fusioni nascono dalla composizione di vettori, tabelle di risposta e 12 primitive; solo 8 coppie hanno un override.
- Limiti di entità simultanee e pulizia alla morte o al cambio d'area.

**Tre nuovi nemici** con IA a stati e preavviso su ogni attacco:
- **Phasemoth**: segna dove ricomparirà, si teletrasporta, si tuffa e poi resta vulnerabile.
- **Echo Warden**: si sintonizza sulla famiglia di Echi usata contro di lui e la resiste; la lama non viene mai resistita.
- **Fracture Sentinel**: raggio bloccato da coperture e muri di Thorn; ventaglio di frammenti intercettabili e respingibili.

**Due mini-boss**, con introduzione, arena chiusa, musica dedicata, seconda fase e ricompensa permanente:
- **Rootbound Sentinel** (opzionale, Grove):
  - radici telegrafate, che in seconda fase diventano linee;
  - Overgrowth seguito da una fase di esaurimento in cui il cuore subisce danno doppio;
  - baccelli di resina che lo stordiscono.
  - Ricompensa: Thorn e Heartwood.
- **Fractured Knight** (Crossing):
  - sciabolate che girano al massimo di circa 35°;
  - scatto con cicatrici temporali;
  - seconda fase con **Echo Rewind**, cioè lo scatto rigiocato al contrario.
  - Ricompensa: Knight's Sigil.

**Shattered Crossing**: una nuova area di isole sospese nel vuoto.
- Percorso principale leggibile e due rami opzionali (il giardino delle radici e l'isola della Star Chart).
- Scorciatoia a leva, 6 lanterne sul percorso e una zona di combattimento complessa (la Sentinel Court).
- 3 enigmi basati sui nuovi Echi:
  - campata alla deriva da fissare con Anchor;
  - ponte crollato da richiamare con Recall;
  - prese di terra da afferrare con Thorn.
- Un'uscita che anticipa il contenuto futuro: la Spira sigillata.

**Progressione tra le aree**
- Passaggio rapido Grove ↔ Crossing, con dissolvenza di circa 0,65 s e banner dell'area.
- Echi, Codex e potenziamenti si mantengono tra le aree.
- Salvataggio v2 con **migrazione dei salvataggi della Fase 2**.

**Codex 2.0**
- Griglia degli 8 Echi, matrice 8×8 delle fusioni, dettaglio con ruolo, costo e cooldown.
- Si equipaggia una coppia toccandola, anche su mobile e senza hover.
- Le fusioni non ancora provate restano misteriose; la Star Chart ne rivela i nomi.

**Scoperta delle fusioni**
- Avviene al primo lancio riuscito.
- Solo la prima in assoluto apre la carta grande, e solo fuori dal combattimento; le successive mostrano un avviso discreto.

**Grafica**
- Nuovo terreno per Crossing: vuoto con profondità e scogliere 2.5D, ponti di pietra, lastre, erba alterata, muri in rovina, cristalli, frammenti fluttuanti e nebbia.
- Sprite dei 5 nuovi personaggi ed effetti dei nuovi poteri.
- **Liane rifatte**: organiche e animate.

**Audio**: musica dedicata a Crossing, strato musicale dei boss ed effetti sonori dei nuovi poteri e nemici.

## 2. Differenze rispetto alla Fase 2
| | Fase 2 | Fase 3 |
|---|---|---|
| Echi / fusioni | 4 / 12 | 8 / 56 |
| Archetipi di nemici | 3 | 6 |
| Mini-boss | 0 | 2 |
| Aree | 1 | 2 (collegate) |
| Potenziamenti permanenti | 0 | 4 |
| Test logici | 21 | 64 |
| Salvataggio | v1 | v2 con migrazione |
| Bundle JS (gzip) | circa 367 KB | circa 395 KB |

## 3. Decisioni prese in autonomia (la skill feature-dev avrebbe chiesto conferma)
- **Phaser 3.90 mantenuto.** Il cambio d'area avviene con riavvio della scena; le texture sono distinte per area, quindi non restano residui.
- **Fonti dei nuovi Echi.** Orbit, Anchor e Recall stanno sul percorso principale prima dei rispettivi enigmi. Thorn viene dal boss opzionale, ma il Knight lo garantisce: per questo l'enigma di Thorn è opzionale.
- **Enigma di Anchor.** Il brief proponeva di "tenere fermo un oggetto mobile"; l'ho realizzato come una campata che si allinea solo per un istante. È più leggibile e non può far cadere il giocatore.
- **Ponte crollato.** Non scompare mai sotto il giocatore: il ritorno al vuoto attende che lui sia sceso.

## 4. Risultati dei test
**Test logici** — `npm test`: **67/67 superati**:
- sim: 21 test;
- echo2: 16 test;
- phase3: 30 test, incluse le regressioni dei checkpoint delle lanterne e i test con l'oracolo che dimostrano l'equità dei due boss.

Typecheck (`tsc --noEmit`) pulito; build di produzione riuscita (JS 1,43 MB, 395 KB gzip).

**Playthrough completo nel browser** — `tools/e2e-full.mjs` sulla build di produzione, con tastiera, mouse e Codex reali. Ultimo run: **exit 0, 0 errori di console**.

| Passo | Esito |
|---|---|
| Grove: ember, rovi, blink, gap, pulse | OK, bot senza aiuti |
| Rootbound Sentinel (opzionale) | Bot: perso in 2 tentativi. **Completato con l'assist QA dichiarato** (vita del boss portata a 1). |
| Masso, Mirror, piastre, passaggio alla Crossing | OK, bot senza aiuti |
| Crossing: orbit, anchor (Court), campata, recall (Warden), ponte crollato, leva | OK, bot senza aiuti (anchor e campata al secondo tentativo) |
| Fractured Knight | Bot: perso in 3 tentativi. **Completato con l'assist QA dichiarato**. |
| Giardino delle radici (Thorn), Star Chart (Blink) | OK, bot senza aiuti |
| Ricaricamento della pagina | OK: area, 8 Echi, 4 potenziamenti, 11 fusioni scoperte, Heartwood applicato |

In un run precedente il bot aveva battuto **entrambi i boss senza assist**. L'esito dei boss varia da un run all'altro per la latenza del bot (50–100 ms per ciclo, a volte secondi). Questi risultati non misurano la difficoltà per un umano. L'equità dei boss è dimostrata dai test con l'oracolo: Rootbound battuto subendo 1 danno, Knight subendo 2.

La durata di questo run (circa 57 minuti reali) **non è una misura valida**: tra 1383 s e 2931 s il log mostra una pausa di circa 25 minuti, quasi certamente la sospensione della macchina, e il tempo di gioco ha continuato a scorrere. Il dato più pulito resta quello del run precedente, circa 16 minuti di gioco con 1 morte.

**Verifiche visive** (`tools/layouts.mjs`, `tools/codexshot.mjs`, screenshot del playthrough):
- risoluzioni 821×462, 1920×1080 e 800×450, renderer WebGL, nessun errore;
- Codex a 821×462 e in touch a 800×450 e 932×430: toccare una cella equipaggia la coppia.

**Code review**: skill code-review a livello high sul diff `master...phase-3`. 10 segnalazioni, tutte corrette (dettagli in [QA.md](QA.md), sezione 4).

## 5. Bug trovati e corretti
Elenco completo in [QA.md](QA.md), sezioni 4–5. Riassunto:
- 10 problemi segnalati dalla code review.
- 6 problemi trovati da playthrough e sonde, tra cui un incontro doppio involontario, un checkpoint mal posizionato, un salto al limite e sciabolate del Knight ingiuste.
- 2 difetti di precisione numerica.
- 1 blocco (softlock) trovato dal playthrough finale: la lanterna della Hollow (34,22) faceva rinascere il giocatore dentro la lapide solida sottostante, e da lì non poteva più muoversi. Ora il checkpoint di ogni lanterna cade sempre su un punto libero, e `respawn` sposta su terreno libero anche i checkpoint dei salvataggi vecchi. Due test di regressione coprono tutte le lanterne di entrambe le aree.

## 6. Prestazioni e dimensioni
- Build: 6 file, circa 1,45 MB, di cui il JS è circa 1,43 MB (395 KB gzip). Restano ampi margini rispetto ai 20 MB della homepage mobile.
- Nessun asset scaricato: la grafica di ogni area viene generata all'ingresso.
- Limiti: particelle 260 + 120, effetti transitori 140, entità per famiglia (zone 10, orbite 3, temporali 3, fantasmi 6) e totale 220.
- Zone bloccanti in cache per tick.
- FPS su hardware reale **non misurati**: i test girano con rendering software a circa 30 FPS.

## 7. Compatibilità CrazyGames
Vedi [CRAZYGAMES.md](CRAZYGAMES.md):
- adapter SDK v3 invariato;
- nessuna pubblicità attiva;
- gameplayStart e gameplayStop gestiti anche nel cambio d'area;
- salvataggi persistenti v2;
- touch verificato, Codex incluso;
- risoluzioni verificate: 821×462, 800×450, 1920×1080 e 932×430.

## 8. Durata stimata del nuovo percorso (design, NON misurata)
| Tratto | Stima per un nuovo giocatore |
|---|---|
| Whispering Grove, percorso principale | 7–10 min |
| Rootbound Sentinel (opzionale) | 2–4 min |
| Crossing: rovine, Court, campata, Warden, ponte | 7–10 min |
| Fractured Knight | 2–4 min |
| Rami opzionali e sperimentazione nel Codex | 2–5 min |
| **Percorso principale cumulativo** | **circa 16–24 min** (circa 14–20 senza gli opzionali) |

Nel run completo più pulito il bot, che non esita come un umano ma muore spesso contro i boss, ha impiegato circa 16 minuti di tempo di gioco, *incluse* le morti e i tentativi. L'ultimo run non è una misura valida (vedi sezione 4). Il valore reale va misurato con i playtest umani: per la raccolta dati vedi [QA.md](QA.md), sezioni 7–8.

## 9. Limitazioni non verificate
- Prestazioni su smartphone, Chromebook e GPU reali.
- Safari ed Edge.
- SDK nell'ambiente `crazygames` reale.
- Audio ascoltato da una persona.
- Difficoltà umana dei boss.
- Durata reale della sessione.

## 10. Problemi ancora aperti
- La difficoltà del Knight per un umano non è nota. L'equità è dimostrata dall'oracolo, ma il bot perde spesso.
- La localizzazione tramite `locale` non è implementata.
- Copertine e video (Fase 6) non sono prodotti.
- Rifugio, spedizioni rigiocabili e boss principale appartengono alla Fase 4, non iniziata come richiesto.

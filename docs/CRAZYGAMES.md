# CrazyGames — conformità e materiali (aggiornato alla Fase 7)

## Fase 7: segreti, reliquie, cinematiche facoltative
Documentazione ufficiale riletta il **2026-11-28**. Pagine lette, tutte raggiungibili, compresa la pagina indice:
- `requirements/technical`, `requirements/gameplay`, `requirements/ads`;
- `sdk/game`;
- `docs.crazygames.com/`.

Cosa conta per questa fase (citazioni dalla documentazione):
- **Download iniziale**: "≤ 50MB", "≤ 20MB" per la homepage mobile. Con l'SDK si misura fino al primo `gameplayStart`.
- **`gameplayStop`**: "on every game break (entering a menu, ending level, pausing the game, ...)". Niente alla perdita di focus. Le cinematiche **non sono citate**.
- **`happytime`**: "There is no need to call this when a level is completed, or an item is obtained"; "Use this feature sparingly".
- **Basic Launch**: "Ads are not allowed in Basic Launch".
- **Novità dalla pagina indice**: il CTR si misura per i Basic Launch avviati dal 23/11/2026; un Basic Launch dura almeno 7 giorni e 500 partite, al massimo 21 giorni.

| Tema | Scelta nella Fase 7 |
|---|---|
| Peso | Bundle principale **1,88 MB** (circa 542 KB gzip) dopo la seconda ondata, era 1,65 MB nella Fase 6. Il prologo resta un chunk separato di 6,7 KB. Nessun file audio o immagine: tutta l'arte nuova è generata in codice all'avvio |
| Primo minuto e caricamento | Invariati: una partita nuova parte nella Grove. I segreti non aggiungono schermate, menu o passaggi prima del primo `gameplayStart` |
| Cinematiche facoltative | Nessuna parte durante un combattimento: la scena aspetta la fine dello scontro. Sono trattate come pausa (`gameplayStop`/`gameplayStart`) come quelle della Fase 6, ed è sempre una nostra deduzione dalla regola "every game break". Tutte si saltano con Esc o con il pulsante Skip, anche al tocco |
| Repliche dall'Archivio | Una scena rivista dall'Archivio è una pausa del gioco (`gameplayStop`), avviata dal giocatore |
| `happytime` | **Non** viene chiamato per reliquie, segreti o easter egg: sono "item obtained". Restano i momenti della Fase 4 (prima fusione, boss, conca, spedizione) |
| Pubblicità | Nessuna. Il Basic Launch resta senza monetizzazione |
| Mobile | Ogni interazione nuova usa il pulsante "interagisci" già esistente. Gli enigmi a sequenza (pietre, organo) si fanno toccando un oggetto alla volta. Nessun enigma richiede l'audio: ogni nota ha tacche e colori |
| Salvataggi | v5, con migrazione da v4 testata. Il campo `world` pesa poche centinaia di byte, molto sotto il limite di 1 MB del Data Module |
| Da osservare dopo il lancio | Quanti giocatori trovano almeno un segreto e se le cinematiche facoltative vengono saltate. Il CTR non dipende da questa fase, ma copertine e video non mostrano ancora i segreti |

## Fase 6: storia e cinematiche
Documentazione SDK e requisiti tecnici riletti il **2026-11-23**:
- `gameplayStop` a ogni interruzione ("every game break: entering a menu, … pausing the game");
- nessuna chiamata alla perdita di focus;
- dimensione iniziale misurata fino al primo `gameplayStart`.

| Tema | Scelta |
|---|---|
| Prologo (partita nuova) | `loadingStop` quando compare; il primo `gameplayStart` arriva quando il controllo passa al giocatore, dopo il prologo (circa 23 s) o subito dopo lo skip (circa 1 s). Non lo anticipo per migliorare le metriche |
| Download iniziale | Il prologo è un chunk di 6,7 KB caricato solo per una partita nuova; bundle principale 1,65 MB (471 KB gzip). Nessun file audio o immagine |
| Scene narrative e dialoghi | Trattati come pausa del gameplay (`gameplayStop` all'inizio, `gameplayStart` alla fine). La documentazione non cita le cinematiche: è una deduzione dalla regola "every game break" |
| Primo minuto | Nessun dialogo obbligatorio prima del primo combattimento; ogni scena si salta con Esc o col pulsante Skip, anche al tocco |
| Pubblicità | Invariata: nessuna nel Basic Launch |
| Salvataggi | v4 con migrazione da v3 testata; nessun progresso perso |
| Da osservare dopo il lancio | Tasso di skip del prologo e conversione nel primo minuto. Se il prologo pesa, si può accorciare o spostare nel menu senza toccare il resto |


Fonte: documentazione ufficiale riletta il **2026-11-21**. Pagine lette:
- requirements/technical, requirements/gameplay, requirements/ads;
- sdk/intro, sdk/game, sdk/user, sdk/data, sdk/video-ads;
- resources/basic-launch-metrics.

La pagina indice `docs.crazygames.com/` non era raggiungibile (errore DNS); le altre sì.

## Fase 5: audit e materiali
- Documentazione su copertine, video e upload riletta il **2026-11-22**. Requisiti:
  - copertine 1920×1080, 800×1200 e 800×800, con il solo titolo come testo e niente immagini sgranate;
  - video di 15–20 s, al massimo 50 MB, 1080p in 16:9 e 2:3, senza audio, aperti dalla copertina;
  - nei video niente schermate nere, cursore, scritte "Play Now" o accelerazioni.
- Audit dell'adapter SDK confermato e coperto da test (`tests/platform.test.ts`): eventi idempotenti, nessun `gameplayStop` alla perdita di focus, nessun annuncio richiesto nel Basic Launch, comportamento sicuro senza SDK.
- Salvataggio con copia di riserva contro la corruzione, sia in locale sia nel Data Module.
- Pacchetto di upload `release/ECHOBORN-CrazyGames.zip`, generato e verificato da `tools/release.mjs`: contenuto, percorsi relativi, build estratta servita come sito statico e avviata senza errori.
- Materiali in `release/covers/`, `release/videos/` e `release/metadata/STORE_TEXT.md`. Checklist del caricamento: [RELEASE_CHECKLIST.md](RELEASE_CHECKLIST.md).

## Cosa è cambiato nella Fase 4 rispetto alla Fase 3
- **Lingua**: il gioco legge `SDK.user.systemInfo.locale`, come chiede la documentazione per la lingua automatica. In mancanza usa la lingua del browser, poi l'inglese. La scelta manuale nelle impostazioni ha la precedenza. Lingue complete: inglese (obbligatoria) e italiano.
- **muteAudio**: invariato. Il flag della piattaforma azzera il bus master ed **è prioritario** sui volumi del gioco: un cursore del gioco non riattiva mai l'audio silenziato dalla piattaforma. Ci si iscrive con `addSettingsChangeListener`.
- **gameplayStart/Stop**:
  - stop su pausa, Codex e ogni finestra modale (Rifugio, altari, risultati, finale);
  - start alla ripresa;
  - nessuna chiamata alla perdita di focus: lì la pausa è solo locale, di simulazione e audio, come richiesto ("Don't call this event when the user switches focus");
  - i cambi d'area sono dissolvenze di circa 0,65 s senza chiamate SDK.
- **happytime**: si chiama con moderazione e mai per un oggetto raccolto o un livello completato in sé. Momenti: prima fusione, Hollow, ingresso nel Crossing, ciascun boss (Archivist compreso), una spedizione completata.
- **Ads**: nessun annuncio nel Basic Launch (`ADS_ENABLED = false`), nessun pulsante rewarded. Se in futuro arrivasse il Full Launch, i punti naturali sarebbero la schermata dei risultati delle spedizioni e il Rifugio, mai durante un combattimento. L'architettura dell'adapter ha già `requestMidgame` con muto e pausa allo start, e ripristino a fine o in caso di errore.
- **Salvataggi**: schema **v3** con migrazione v1→v3 e v2→v3 testata. Il Data Module, quando attivo, resta la fonte principale; il ripiego su localStorage vale solo fuori da CrazyGames o se il modulo risulta disabilitato. Il salvataggio pesa pochi KB, ben sotto il limite di 1 MB.

## Differenze tra il brief e la documentazione ufficiale
| Tema | Brief | Documentazione | Scelta |
|---|---|---|---|
| Successo Basic Launch | 15+ min, D1 ≥ 15%, conversione a 1 min ≥ 80% | "10+ minuti" di tempo di gioco medio, D1 "10–15%", conversione "80%+"; il CTR diventa la quarta metrica per i Basic Launch dal 23/11/2026 | I target del brief restano obiettivi interni più ambiziosi; **non sono misurati** |
| Lingua | EN + IT, locale SDK | Inglese obbligatorio; per le altre lingue `systemInfo.locale` con ripiego sull'inglese | Implementato così |
| Rilevamento mobile | — | Usare `systemInfo.device.type`, non `ontouchstart` | systemInfo; in locale ripiego sul primo tocco |
| Salvataggi | Data Module + ripiego locale | "Fully rely on the Data Module" | Data Module quando attivo; localStorage solo fuori da CrazyGames |
| Focus perso | — | Non chiamare gameplayStop | Pausa locale, nessuna chiamata SDK |
| Tasto Esc | — | Esc chiude il fullscreen | Esc chiude solo le finestre del gioco; la pausa è su P e su un pulsante a schermo |

## Stato dei requisiti tecnici
| Requisito | Stato |
|---|---|
| Download iniziale ≤ 20 MB (homepage mobile), ≤ 50 MB in generale | ✅ Fase 7: JS 1,88 MB (542 KB gzip), più il chunk del prologo di 6,7 KB e CSS e font. Zip di upload rigenerato: 557 KB, 8 file, 1,94 MB estratti |
| ≤ 1.500 file, ≤ 250 MB | ✅ 8 file |
| Percorsi relativi | ✅ `base: './'` |
| Build compressa | ⏳ Brotli o Gzip si applicano al momento del caricamento su CrazyGames |
| Tempo fino al gameplay | ✅ nessun asset esterno; le texture di ogni area vengono generate all'ingresso. La misura su hardware reale non è fatta |
| Nessun pulsante fullscreen custom | ✅ |
| `user-select: none` | ✅ |
| Fisica indipendente dal refresh rate | ✅ passo fisso a 60 tick/s, test di determinismo |
| Leggibilità a 800×450, 821×462, 907×510, 1080×607, 1216×684, 1920×1080 | ✅ verificata con screenshot (Fasi 4 e 5) e con uno scenario touch reale a 800×450 |
| Inglese obbligatorio | ✅ |
| Entrata immediata nel gameplay | ✅ una partita nuova parte nella Grove, senza menu; il Rifugio arriva dopo |
| PEGI 12 | ✅ violenza fantasy stilizzata, nessun sangue |
| Nessun login esterno, nessuna cross-promotion | ✅ |

## Descrizione (inglese, fedele al contenuto attuale)
> The world shattered, but its creatures left echoes behind. Collect eight echoes, fuse two at a time and discover 56 powers where order matters. Cross a whispering forest and a bridge hanging over the void, then make a home in the Hollow Refuge: forge new pairings, set out on seeded expeditions that change every time (hunt a Fracture, recover lost memories, or survive with borrowed echoes), and bring back Memory Shards to mend the Heart Crystal. At the end waits the Archivist, a keeper that records what you do and plays it back against you. Unless you teach it the wrong lesson.

## Controlli
**Desktop**:
- WASD o frecce per muoversi (su AZERTY: ZQSD); mouse per mirare.
- Click sinistro per colpire, click destro per lanciare l'Eco (anche K).
- Spazio per schivare; Q per invertire gli Echi; E per interagire e parlare.
- Tab per il Codex e P per la pausa.
- Tutti i tasti si possono rimappare; la lingua si cambia nelle impostazioni.

**Mobile**:
- Joystick virtuale a sinistra.
- Pulsanti Strike, Echo, Dodge, ⇄ e Use.
- Codex, Tavolo, Cuore e Archivio si usano interamente con il tocco.

## Copertine e video (prodotti nella Fase 5)
- **Copertine** in `release/covers/`: 1920×1080, 800×1200 e 800×800, composte con la grafica del gioco. L'eroe lancia, Ember e Blink si fondono sopra di lui, dietro c'è la Frattura; l'unico testo è il titolo.
  - Riserva: sono in pixel art, e le linee guida sconsigliano immagini "pixelated".
  - Brief per un'illustrazione definitiva: [PHASE5_REPORT.md](PHASE5_REPORT.md), sezione 14.
- **Video** in `release/videos/`: 16:9 a 1920×1080 (29,1 MB) e 2:3 a 720×1080 (25,7 MB), 20 s ciascuno.
  - Gameplay reale della build di produzione, in un'unica ripresa, senza audio, aperto dalla copertina.
  - Contenuto: una fusione nella Grove, la Corte della Crossing, l'Archivist che registra e rigioca le azioni.
  - Formato WebM VP9: se il portale lo rifiutasse, convertire in MP4 H.264.
- **Testi dello store** in `release/metadata/STORE_TEXT.md`: titolo, descrizione breve e lunga, controlli presi dal codice, categoria, tag e lingue.

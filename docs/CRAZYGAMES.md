# CrazyGames — conformità e materiali (aggiornato alla Fase 4)

Fonte: documentazione ufficiale riletta il **2026-11-21**. Pagine lette:
- requirements/technical, requirements/gameplay, requirements/ads;
- sdk/intro, sdk/game, sdk/user, sdk/data, sdk/video-ads;
- resources/basic-launch-metrics.

La pagina indice `docs.crazygames.com/` non era raggiungibile (errore DNS); le altre sì.

## Cosa è cambiato rispetto alla Fase 3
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
| Download iniziale ≤ 20 MB (homepage mobile), ≤ 50 MB in generale | ✅ 1,62 MB in totale (JS 1,58 MB, circa 442 KB gzip) |
| ≤ 1.500 file, ≤ 250 MB | ✅ 6 file |
| Percorsi relativi | ✅ `base: './'` |
| Build compressa | ⏳ Brotli o Gzip si applicano al momento del caricamento su CrazyGames |
| Tempo fino al gameplay | ✅ nessun asset esterno; le texture di ogni area vengono generate all'ingresso. La misura su hardware reale non è fatta |
| Nessun pulsante fullscreen custom | ✅ |
| `user-select: none` | ✅ |
| Fisica indipendente dal refresh rate | ✅ passo fisso a 60 tick/s, test di determinismo |
| Leggibilità a 800×450, 821×462, 932×430, 1920×1080 | ✅ verificata con screenshot (Rifugio, Tavolo, Cuore, Codex, spedizione, Archivist) |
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

## Copertine e video (Fase 6, non ancora prodotti)
- **Copertine** 1920×1080, 800×1200, 800×800: il protagonista davanti al Cristallo del Cuore fratturato, con l'Archivist che si staglia alle spalle e una copia rossa del giocatore. Solo il titolo come testo.
- **Video** di 15–20 s, nei formati 16:9 e 2:3, senza audio:
  1. una fusione scoperta;
  2. una stanza di spedizione con un élite;
  3. la scelta all'altare;
  4. l'Archivist che registra e replica le azioni, con il contraccolpo sul suo sigillo.

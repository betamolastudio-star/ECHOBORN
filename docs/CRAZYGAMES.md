# CrazyGames — conformità e materiali (bozza, fase 1–2)

Fonte: documentazione ufficiale letta il 2026-11-18 (requirements/technical, gameplay, ads, game-covers, quality; sdk/intro, game, video-ads, data, user; resources/basic-launch-metrics).

## Differenze tra il brief e la documentazione ufficiale
| Tema | Brief | Documentazione | Scelta |
|---|---|---|---|
| Successo Basic Launch | 15+ min, D1 ≥ 15% | 10+ min di play time, D1 10–15%; CTR come quarta metrica dal 23/11/2026 | I target del brief restano obiettivi interni più ambiziosi |
| Tasti | P per pausa | Evitare Esc (chiude il fullscreen) | Nessun uso di Esc; P e un pulsante a schermo |
| Rilevamento mobile | — | Usare `systemInfo.device.type`, non `ontouchstart` | systemInfo; in locale fallback sul primo tocco |
| Salvataggi | Data Module se disponibile | Il gioco deve basarsi interamente sul Data Module | Data Module quando attivo e funzionante; localStorage solo fuori da CrazyGames o se il modulo risulta disabilitato |
| Focus perso | Pausa | Non chiamare gameplayStop alla perdita di focus | Pausa locale di simulazione e audio, nessuna chiamata SDK |

## Stato requisiti tecnici
| Requisito | Stato |
|---|---|
| Download iniziale ≤ 20 MB (mobile homepage) | ✅ 1,4 MB totali, ~380 KB gzip |
| ≤ 1.500 file | ✅ 6 file |
| Percorsi relativi | ✅ `base: './'` |
| Build compressa | ⏳ CrazyGames richiede Brotli/Gzip lato upload: da verificare al momento del caricamento |
| Nessun pulsante fullscreen custom | ✅ |
| `user-select: none` sul body | ✅ |
| iOS: `AudioContext.resume()` in un gesto | ✅ |
| Fisica indipendente dal refresh rate | ✅ simulazione a passo fisso, test di determinismo |
| Leggibilità 821×462, 800×450, 1920×1080 | ✅ verificato con screenshot; altre misure da controllare |
| Inglese obbligatorio | ✅ testi in inglese; localizzazione via `locale` non ancora implementata |
| Entrata immediata nel gameplay | ✅ nessun menu iniziale |
| gameplayStart solo quando si gioca | ✅ dopo il primo frame giocabile; stop su pausa, Codex, carte modali |
| loadingStart/loadingStop | ✅ |
| happytime con moderazione | ✅ prima fusione, Hollow completata, foresta completata (massimo 1 al minuto) |
| muteAudio della piattaforma | ✅ ha priorità sui volumi interni |
| Ads | ✅ Basic Launch: `ADS_ENABLED = false`, nessuna richiesta e nessun pulsante rewarded. Midgame predisposto (callback adStarted/adFinished/adError) per il Full Launch |
| PEGI 12 | ✅ violenza fantasy stilizzata, nessun sangue |

## Descrizione (inglese, bozza fedele al contenuto attuale)
> The world shattered, but its creatures left echoes behind. Collect the echoes of vanished beasts, fuse two at a time in your Resonator, and discover powers no one has seen. Order matters: Ember then Blink throws a seed and pulls you into the blast; Blink then Ember leaves fire wherever you step. Mirror replays the last four seconds of everything you did, so your past self fights at your side and holds pressure plates for you. Explore a hand-crafted pixel forest, burn through brambles, cross fractures and outsmart creatures that telegraph every attack.

## Controlli
**Desktop**: WASD o frecce per muoversi (su AZERTY: ZQSD), mouse per mirare, click sinistro per colpire, click destro per lanciare l'Eco, Spazio per schivare, Q per invertire l'ordine degli Echi, E per interagire, Tab per il Codex, P per la pausa. Tutti i tasti si possono rimappare nelle impostazioni.
**Mobile**: joystick virtuale a sinistra; pulsanti Strike, Echo, Dodge, ⇄ (inverti ordine) e Use (compare vicino agli oggetti) a destra; libro e pausa in alto.

## Copertine e video (fase 6, non ancora prodotti)
- Copertine 1920×1080, 800×1200, 800×800: Ilo in primo piano con il Risonatore acceso, due Echi (Ember arancio, Blink azzurro) che si fondono nella lente; foresta e Frattura viola sullo sfondo; solo il titolo come testo. Da realizzare componendo gli sprite del gioco ingranditi a multipli interi (niente immagini sfocate o pixel non uniformi).
- Video 15–20 s, 16:9 e 2:3, senza audio, primo fotogramma = copertina: 0–3 s Ilo e la Frattura; 3–8 s Ember brucia i rovi; 8–13 s scoperta "Flashfire" e combattimento; 13–18 s il doppio di Mirror sulle piastre; 18–20 s Thudhorn stordito contro le rocce. Acquisizione con Playwright a 1080p senza cursore.

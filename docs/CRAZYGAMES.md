# CrazyGames — conformità e materiali (aggiornato alla Fase 3)

Fonte: documentazione ufficiale letta il 2026-11-18 (requirements/technical, gameplay, ads, game-covers, quality; sdk/intro, game, video-ads, data, user; resources/basic-launch-metrics).
In Fase 3 l'adapter SDK ([src/platform/CrazyGames.ts](../src/platform/CrazyGames.ts)) **non è stato modificato**, quindi non è stato necessario ricontrollare la documentazione. Se nelle fasi successive si interverrà sull'SDK (ads del Full Launch), andrà riletta prima.

## Differenze tra il brief e la documentazione ufficiale
| Tema | Brief | Documentazione | Scelta |
|---|---|---|---|
| Successo Basic Launch | 15+ min, D1 ≥ 15% | 10+ min di tempo di gioco, D1 10–15%; il CTR diventa la quarta metrica dal 23/11/2026 | I target del brief restano obiettivi interni più ambiziosi |
| Tasti | P per pausa | Evitare Esc (chiude il fullscreen) | Nessun uso di Esc; P e un pulsante a schermo |
| Rilevamento mobile | — | Usare `systemInfo.device.type`, non `ontouchstart` | systemInfo; in locale ripiego sul primo tocco |
| Salvataggi | Data Module se disponibile | Il gioco deve basarsi interamente sul Data Module | Data Module quando attivo e funzionante; localStorage solo fuori da CrazyGames o se il modulo risulta disabilitato |
| Focus perso | Pausa | Non chiamare gameplayStop alla perdita di focus | Pausa locale di simulazione e audio, nessuna chiamata SDK |

## Stato dei requisiti tecnici
| Requisito | Stato |
|---|---|
| Download iniziale ≤ 20 MB (mobile homepage) | ✅ circa 1,45 MB totali, circa 395 KB gzip (Fase 2: circa 370 KB) |
| ≤ 1.500 file | ✅ 6 file |
| Percorsi relativi | ✅ `base: './'` |
| Caricamento progressivo | ✅ la grafica di ogni area (terreno, file di oggetti, atmosfera) viene generata solo all'ingresso nell'area; nessun download aggiuntivo |
| Build compressa | ⏳ CrazyGames richiede Brotli o Gzip lato upload: da verificare al caricamento |
| Nessun pulsante fullscreen custom | ✅ |
| `user-select: none` sul body | ✅ |
| iOS: `AudioContext.resume()` in un gesto | ✅ |
| Fisica indipendente dal refresh rate | ✅ passo fisso; il test di determinismo copre tutti gli 8 Echi |
| Leggibilità a 821×462, 800×450, 1920×1080, 932×430 | ✅ verificata con screenshot, incluso il Codex su touch |
| Inglese obbligatorio | ✅ testi in inglese; localizzazione via `locale` non implementata |
| Entrata immediata nel gameplay | ✅ nessun menu iniziale |
| gameplayStart solo quando si gioca | ✅ stop su pausa, Codex e carte modali. Il passaggio tra aree è una dissolvenza di circa 0,65 s senza chiamate SDK; la scena riparte già giocabile |
| loadingStart/loadingStop | ✅ |
| happytime con moderazione | ✅ prima fusione, Hollow, ingresso nel Crossing, ciascun boss (al massimo uno al minuto) |
| muteAudio della piattaforma | ✅ |
| Ads | ✅ Basic Launch: `ADS_ENABLED = false`, nessuna richiesta e nessun pulsante rewarded |
| Salvataggi | ✅ schema v2 con migrazione automatica dei salvataggi v1 (Fase 2), testata |
| PEGI 12 | ✅ violenza fantasy stilizzata, nessun sangue |

## Descrizione (inglese, fedele al contenuto attuale)
> The world shattered, but its creatures left echoes behind. Collect eight echoes, fuse two at a time in your Resonator and discover 56 different powers. Order matters: Thorn then Blink raises a corridor of spikes you dash through, while Blink then Thorn leaves a spiral of spikes where you stood. Mirror replays the last four seconds of everything you did; Recall sends a disc back along its own path and brings fallen bridges back for a moment. Explore a living pixel forest and a broken crossing hanging over the void, outsmart creatures that teleport, learn your tactics or fire crystal beams, and face two guardians that telegraph every blow.

## Controlli
**Desktop**:
- WASD o frecce per muoversi (su AZERTY: ZQSD); mouse per mirare.
- Click sinistro per colpire; click destro per lanciare l'Eco.
- Spazio per schivare; Q per invertire l'ordine degli Echi; E per interagire.
- Tab per il Codex, con la matrice delle fusioni e il cambio degli Echi; P per la pausa.
- Tutti i tasti si possono rimappare.

**Mobile**:
- Joystick virtuale a sinistra.
- A destra i pulsanti Strike, Echo, Dodge, ⇄ e Use (compare vicino agli oggetti).
- In alto il libro (Codex) e la pausa.
- Il Codex si usa interamente con il tocco.

## Copertine e video (Fase 6, non ancora prodotti)
- **Copertine** 1920×1080, 800×1200, 800×800: Ilo con il Risonatore acceso tra due Echi che si fondono; sullo sfondo una metà foresta e una metà Crossing sospeso nel vuoto; solo il titolo come testo.
- **Video** di 15–20 s, nei formati 16:9 e 2:3, senza audio:
  1. 0–3 s: la Frattura nella foresta.
  2. 3–7 s: scoperta di una fusione (avviso e Codex).
  3. 7–12 s: Briar Gate e Gravitational Prison in combattimento.
  4. 12–16 s: la campata incatenata con Anchor, poi il ponte richiamato con Recall.
  5. 16–20 s: il Fractured Knight e il suo Echo Rewind.

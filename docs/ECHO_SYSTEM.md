# Echo Forging 2.0 — sistema delle fusioni

## Principio
Il Risonatore contiene due Echi.
- **Primario (vettore)**: esegue l'azione ed emette eventi durante la sua vita.
- **Secondario (infusione)**: reagisce agli eventi che accetta, con una *primitiva* di gioco.
- `Q` inverte i due slot: **A→B ≠ B→A**. Con 8 Echi ci sono 8 × 7 = **56 fusioni ordinate**, tutte giocabili.

Le fusioni non sono 56 implementazioni separate. Nascono dalla composizione di:
- **8 vettori**, registro `CARRIERS` in [src/sim/echo/caster.ts](../src/sim/echo/caster.ts);
- **8 tabelle di risposta**, dati in `RESPONSES`: evento → primitiva;
- **12 primitive**, registro `runPrim`: blast, wave, phantom, teleport, patch, spiral, root, snare, core, well, yank, rewind;
- **8 "eco di un potere"** (`ECHO_OF`), che Recall usa come infusione per far accadere di nuovo un potere dove è finito;
- **8 override di coppia** (`PAIR_OVERRIDES`, ✱ nella tabella), limitati per test a ≤ 10.

## Eventi emessi dai vettori
| Vettore | start | impact | hit | tick | end |
|---|---|---|---|---|---|
| Ember | — | — | ogni nemico nell'esplosione | — | esplosione |
| Blink | partenza | — | nemici attraversati | — | arrivo |
| Pulse | — | primo nemico colpito | ogni nemico spinto | — | origine, a onda finita |
| Mirror | comparsa del doppio (lo segue) | — | colpi del doppio | — | dove svanisce |
| Thorn | muro eretto | — | primo contatto per nemico | ogni 1 s | muro appassito |
| Anchor | — | morso (nemico, oggetto o paletto) | nemico incatenato | — | catena spezzata |
| Orbit | nuclei creati | primo contatto o intercetto | ogni colpo dei nuclei | ogni 1,25 s | nuclei spenti |
| Recall | lancio | punto di svolta | colpi all'andata e al ritorno | — | ritorno all'origine |

I 4 vettori della Fase 2 emettono esattamente gli stessi eventi di prima: le 12 fusioni originali sono invariate.

## Regole del FusionCtx
- `end` scatta una volta sola e non consuma il budget.
- Gli altri eventi condividono `maxTriggers` (per infusione da 1 a 3).
- Le infusioni di movimento (Blink) scattano al massimo una volta.
- Gli eventi `hit` applicano l'infusione con potenza 0,85.

## Casi limite (testati)
| Caso | Comportamento |
|---|---|
| Bersaglio morto o rimosso a metà effetto | Catene e nuclei restano sull'ultima posizione nota e l'evento `end` viene comunque risolto |
| Morte del giocatore durante un potere | I poteri ancorati al giocatore (`cancelOnDeath`: nuclei di Orbit) spariscono; le infusioni di movimento non spostano mai un giocatore caduto |
| Cambio d'area | Ogni area ha il proprio World: tutti gli effetti muoiono con esso |
| Mirror senza registrazione | Il doppio compare al tuo fianco e colpisce una volta; funziona con tutte le 7 infusioni |
| Respawn | La registrazione viene azzerata: il doppio non rigioca mai un percorso precedente alla caduta |
| Oggetto richiamato distrutto o bloccato | `onRecall` restituisce false e non succede nulla; un masso su una piastra risolta non può essere richiamato |
| Mirror dentro Mirror | Mai registrato (niente ricorsione); i lanci registrati di Ember, Pulse, Thorn, Anchor e Recall vengono rigiocati a potenza 0,5 |

## Limiti di entità simultanee
`ECHO_BAL.caps`:
- zone: 10;
- gruppi orbitanti: 3;
- entità temporali (doppi, dischi, rewind): 3;
- fantasmi: 6;
- totale: 220.

Quando si supera il limite si ritira la più vecchia della stessa famiglia. Il tetto totale ritira solo poteri del giocatore, mai i preavvisi dei nemici o il doppio di Mirror. Le particelle sono limitate a 260 + 120 e gli effetti transitori a 140.

## Determinismo
- Simulazione a passo fisso, 60 tick/s.
- RNG con seme.
- Nessun `Math.random` nella simulazione.
- I test confrontano 600 tick di lanci con tutti gli 8 Echi eseguiti due volte e verificano risultati identici.
- Recall registra solo la traiettoria del proprio disco: non esiste un rewind del mondo.

## Bilanciamento
[src/sim/echo/profile.ts](../src/sim/echo/profile.ts) lancia ogni fusione nello stesso scenario deterministico: 4 bersagli fissi (uno pesante), una registrazione di 70 tick e una bomba in arrivo. Misura:
- danno inflitto;
- secondi-nemico di controllo (radicato o rallentato);
- spostamento del giocatore;
- proiettili fermati.

I test verificano che:
- nessuna fusione superi di 4 volte la mediana di danno per risonanza;
- esista almeno una fusione forte in controllo (≥ 4 s), una in mobilità (≥ 50 px) e almeno 6 difensive;
- tutte le 56 firme di comportamento siano distinte, e l'inversione di ogni coppia ne cambi sempre la firma.

## Echo Residue (Fase 4)
Alcuni lanci lasciano una traccia visibile nel mondo. È attiva solo nei contenuti post-Crossing (Rifugio, spedizioni, Stacks): Grove e Crossing mantengono le regole della Fase 3. Codice: [src/sim/residue.ts](../src/sim/residue.ts).

| Residuo | Lasciato da (vettore) | Effetto proprio |
|---|---|---|
| Rift | Blink (punto di partenza) | entrandoci ti riporta al punto di arrivo; anche i nemici possono usarlo |
| Cinder | Impatto di Ember, schivata con Glass Step | brucia i nemici che ci stanno sopra (0,5 danni ogni 0,5 s, tag fuoco) |
| Node | Mirror (dove il doppio svanisce) | il prossimo lancio fatto al suo interno è più forte del 30% (il nodo si consuma) |

Interazioni:
- un'onda di **Pulse** lo destabilizza: esplosione di 2 danni in 28 px; un Node ripristina anche 25 di risonanza;
- una catena di **Anchor** lo fissa per 12 s; i residui fissati premono le prese degli enigmi;
- un disco di **Recall** lo raccoglie e lo deposita ai piedi del giocatore quando torna;
- un doppio di **Mirror** che lo attraversa lo riattiva a metà potenza;
- gli **Echo Warden** se ne nutrono e ottengono uno scudo di 3 colpi;
- un'esplosione di residuo rompe i **muri crepati** delle nicchie segrete.

Regole e limiti:
- durata 5 s (10 con Residue Weaver), al massimo 4 attivi (6 con Residue Weaver): quando si supera il limite svanisce il più vecchio;
- sono effetti deterministici della simulazione, non vengono salvati, e un cambio d'area li cancella.

Test: [tests/residue.test.ts](../tests/residue.test.ts).

## Tabella delle 56 fusioni
Generata da `node tools/fusion-table.ts`: i nomi e le descrizioni vengono dai dati del gioco, i numeri dal profilo misurato. "Test ✔" significa che la coppia:
- si lancia e si risolve senza effetti pendenti;
- ha una firma distinta;
- inverte in un comportamento diverso.

<!-- fusion-table:start -->
| # | Primario | Secondario | Nome | Comportamento | Uso tattico (misurato) | Danno / Controllo (s) / Mobilità (px) / Difesa | Costo / Cooldown | Test |
|---|---|---|---|---|---|---|---|---|
| 1 | Ember | Blink | **Flashfire** | The seed bursts, then you snap to the blast. | Mobilità (danno 12) | 12 / 0 / 24 / 0 | 41 / 0.9s | ✔ |
| 2 | Ember | Pulse | **Blast Bloom** | The burst blooms into a shockwave. | Controllo (danno 16, ferma proiettili) | 16 / 0 / 0 / 1 | 47 / 0.9s | ✔ |
| 3 | Ember | Mirror | **Cinder Afterimage** | A phantom strikes inside the smoke of the burst. | Danno (danno 12) | 12 / 0 / 0 / 0 | 54 / 0.9s | ✔ |
| 4 | Ember | Thorn | **Briar Blast** | The burst seeds thorn patches under everything it hits. | Controllo (danno 13.5) | 13.5 / 0.9 / 0 / 0 | 45 / 0.9s | ✔ |
| 5 | Ember | Anchor | **Tar Burst** | Enemies caught in the burst are rooted; a snare lingers in the crater. | Controllo (danno 12) | 12 / 2 / 0 / 0 | 42 / 0.9s | ✔ |
| 6 | Ember | Orbit | **Ember Moons** | Cores latch onto the enemies the burst struck, then circle the crater. | Danno (danno 15) | 15 / 0 / 0 / 0 | 48 / 0.9s | ✔ |
| 7 | Ember | Recall | **Phoenix Trace** ✱ | The burst rebuilds itself in reverse a moment later and strikes again. | Danno (danno 12) | 12 / 0 / 0 / 0 | 43 / 0.9s | ✔ |
| 8 | Blink | Ember | **Cinder Step** | Leave a delayed burst where you were and where you land. | Danno (danno 7.5, sposta di 66px) | 7.5 / 0 / 66 / 0 | 37 / 0.7s | ✔ |
| 9 | Blink | Pulse | **Shock Step** | Shockwaves on departure and arrival. | Controllo (danno 9.5, sposta di 66px, ferma proiettili) | 9.5 / 0 / 66 / 1 | 39 / 0.7s | ✔ |
| 10 | Blink | Mirror | **Twin Step** | Phantoms strike at both ends of your step. | Danno (sposta di 66px) | 5 / 0 / 66 / 0 | 46 / 0.7s | ✔ |
| 11 | Blink | Thorn | **Razor Departure** ✱ | A spiral of spikes erupts where you stood. | Controllo (danno 11, sposta di 66px) | 11 / 3.6 / 66 / 0 | 37 / 0.7s | ✔ |
| 12 | Blink | Anchor | **Snare Step** | Enemies you pass through are rooted; your landing leaves a snare. | Controllo (sposta di 66px) | 2 / 3.8 / 66 / 0 | 34 / 0.7s | ✔ |
| 13 | Blink | Orbit | **Comet Step** | A core stays to guard where you left; another escorts you. | Difesa (sposta di 66px) | 5.5 / 0 / 66 / 0 | 40 / 0.7s | ✔ |
| 14 | Blink | Recall | **Twin Pass** | Your step echoes back to where it began, cutting everything in between. | Danno (sposta di 66px) | 3.4 / 0 / 66 / 0 | 35 / 0.7s | ✔ |
| 15 | Pulse | Ember | **Kindled Wave** | Enemies caught by the wave carry a burst with them. | Danno (danno 10.8, ferma proiettili) | 10.8 / 0 / 0 / 1 | 49 / 1.1s | ✔ |
| 16 | Pulse | Blink | **Rebound** | Shove, then dart to the first enemy struck. | Mobilità (ferma proiettili) | 4 / 0 / 21 / 1 | 45 / 1.1s | ✔ |
| 17 | Pulse | Mirror | **Echo Quake** | A phantom strikes the first enemy the wave reaches. | Danno (danno 6, ferma proiettili) | 6 / 0 / 0 / 1 | 58 / 1.1s | ✔ |
| 18 | Pulse | Thorn | **Thorn Bloom** | The wave plants thorns under the enemies it shoves. | Controllo (danno 9.5, ferma proiettili) | 9.5 / 3.3 / 0 / 1 | 49 / 1.1s | ✔ |
| 19 | Pulse | Anchor | **Shackle Wave** | The first two enemies are rooted right where the wave flings them. | Controllo (ferma proiettili) | 4 / 3.1 / 0 / 1 | 46 / 1.1s | ✔ |
| 20 | Pulse | Orbit | **Ripple Moons** | A core latches onto the first enemy struck; two more guard you as the wave fades. | Difesa (danno 10, ferma proiettili) | 10 / 0 / 0 / 1 | 52 / 1.1s | ✔ |
| 21 | Pulse | Recall | **Undertow** | Shoved enemies are dragged back toward you, then the wave rolls out again. | Controllo (ferma proiettili) | 4.6 / 0 / 0 / 1 | 47 / 1.1s | ✔ |
| 22 | Mirror | Ember | **Cinder Phantom** | Your double replays your attacks and ends in a burst. | Danno | 4.8 / 0 / 0 / 0 | 63 / 2.4s | ✔ |
| 23 | Mirror | Blink | **Phantom Swap** | Your double replays your moves, then you take its place. | Mobilità | 0.7 / 0 / 0 / 0 | 59 / 2.4s | ✔ |
| 24 | Mirror | Pulse | **Phantom Quake** | Your double replays your moves and ends with a shockwave. | Controllo (ferma proiettili) | 4.7 / 0 / 0 / 1 | 65 / 2.4s | ✔ |
| 25 | Mirror | Thorn | **Bramble Phantom** | Your double sows thorns where it appears, where it strikes and where it fades. | Controllo | 1.7 / 0.8 / 0 / 0 | 63 / 2.4s | ✔ |
| 26 | Mirror | Anchor | **Shackled Phantom** | Enemies your double strikes are rooted; it leaves a snare where it fades. | Controllo | 0.7 / 3.7 / 0 / 0 | 60 / 2.4s | ✔ |
| 27 | Mirror | Orbit | **Phantom Constellation** | Your double replays your moves with a core circling it. | Danno | 3.7 / 0 / 0 / 0 | 66 / 2.4s | ✔ |
| 28 | Mirror | Recall | **Rewound Phantom** | Enemies your double strikes are dragged toward you; it strikes once more as it fades. | Utilità | 2.9 / 0 / 0 / 0 | 61 / 2.4s | ✔ |
| 29 | Thorn | Ember | **Kindling Hedge** | The wall bursts into flame as it rises and as it withers. | Danno (danno 7.7) | 7.7 / 0 / 0 / 0 | 45 / 1.2s | ✔ |
| 30 | Thorn | Blink | **Briar Gate** ✱ | Raise a corridor of spikes along your aim and dash straight through it. | Mobilità (danno 7.6, sposta di 66px) | 7.6 / 3.5 / 66 / 0 | 41 / 1.2s | ✔ |
| 31 | Thorn | Pulse | **Bramble Bellows** | The wall breathes shockwaves that shove enemies away from it. | Controllo | 3.9 / 0 / 0 / 0 | 47 / 1.2s | ✔ |
| 32 | Thorn | Mirror | **Thornguard** | Phantoms rise from the wall and strike as it grows and withers. | Danno | 4.4 / 0 / 0 / 0 | 54 / 1.2s | ✔ |
| 33 | Thorn | Anchor | **Snare Hedge** | Enemies that touch the wall are rooted against it. | Controllo (controllo 5.3s) | 5.6 / 5.3 / 0 / 0 | 42 / 1.2s | ✔ |
| 34 | Thorn | Orbit | **Bramble Satellites** | Cores circle the wall and anything that touches it. | Difesa | 5.8 / 0 / 0 / 0 | 48 / 1.2s | ✔ |
| 35 | Thorn | Recall | **Perennial Wall** | When the wall withers it grows back once; enemies touching it are dragged toward you. | Controllo | 1.4 / 0 / 0 / 0 | 43 / 1.2s | ✔ |
| 36 | Anchor | Ember | **Detonator Chain** | The chained target carries a fuse; the chain bursts again when it snaps. | Danno | 3.3 / 1.6 / 0 / 0 | 39 / 0.9s | ✔ |
| 37 | Anchor | Blink | **Grapple Line** | Chain an enemy, then pull yourself to it. | Mobilità | 0.5 / 1.6 / 32 / 0 | 35 / 0.9s | ✔ |
| 38 | Anchor | Pulse | **Shackle Shock** | A shockwave bursts from the chained target and shoves its friends away. | Controllo | 2.5 / 1.6 / 0 / 0 | 41 / 0.9s | ✔ |
| 39 | Anchor | Mirror | **Pinned Phantom** | A phantom strikes whatever you chain, and again when the chain snaps. | Danno | 4.5 / 1.6 / 0 / 0 | 48 / 0.9s | ✔ |
| 40 | Anchor | Thorn | **Bramble Stake** | Thorns grow around the chained target and where the chain ends. | Controllo (danno 9, controllo 5s) | 9 / 5 / 0 / 0 | 39 / 0.9s | ✔ |
| 41 | Anchor | Orbit | **Gravitational Prison** ✱ | A core orbits the chain point and drags nearby enemies into a slowing well. | Controllo (danno 7.5, controllo 12.3s) | 7.5 / 12.3 / 0 / 0 | 42 / 0.9s | ✔ |
| 42 | Anchor | Recall | **Reeling Chain** | Reel the chained enemy toward you; the chain lashes out again as it snaps. | Utilità (controllo 8.8s) | 0.5 / 8.8 / 0 / 0 | 37 / 0.9s | ✔ |
| 43 | Orbit | Ember | **Cinder Halo** | A burst greets the cores as they appear, and they ignite what they touch. | Danno (danno 6.9, ferma proiettili) | 6.9 / 0 / 0 / 1 | 51 / 2.2s | ✔ |
| 44 | Orbit | Blink | **Satellite Jump** | Dart to the first enemy your cores touch. | Mobilità (ferma proiettili) | 0 / 0 / 17 / 1 | 47 / 2.2s | ✔ |
| 45 | Orbit | Pulse | **Shock Halo** | Shockwaves ripple out when the cores spawn and on their first contact. | Difesa (ferma proiettili) | 2.5 / 0 / 0 / 1 | 53 / 2.2s | ✔ |
| 46 | Orbit | Mirror | **Echo Satellite** | A phantom repeats the cores’ first strike, and they fade in a final strike. | Danno (ferma proiettili) | 4.4 / 0 / 0 / 1 | 60 / 2.2s | ✔ |
| 47 | Orbit | Thorn | **Thorn Halo** | The cores seed thorns under the enemies they strike. | Controllo (ferma proiettili) | 4.6 / 2.8 / 0 / 1 | 51 / 2.2s | ✔ |
| 48 | Orbit | Anchor | **Bound Satellite** | The first enemies your cores strike are rooted. | Controllo (ferma proiettili) | 2.8 / 2.1 / 0 / 1 | 48 / 2.2s | ✔ |
| 49 | Orbit | Recall | **Tidal Halo** | Struck enemies are dragged toward you; the cores re-form where they faded. | Difesa (danno 6.3, ferma proiettili) | 6.3 / 0 / 0 / 1 | 49 / 2.2s | ✔ |
| 50 | Recall | Ember | **Reignition** ✱ | The disc bursts at its turn and again when it comes home. | Danno (danno 6) | 6 / 0 / 0 / 0 | 41 / 0.8s | ✔ |
| 51 | Recall | Blink | **Turnback Step** | Snap to the disc at its turning point while it flies home without you. | Mobilità | 0 / 0 / 33 / 0 | 37 / 0.8s | ✔ |
| 52 | Recall | Pulse | **Boomerang Quake** ✱ | Shockwaves at the turning point and at home. | Controllo (ferma proiettili) | 5.5 / 0 / 0 / 1 | 43 / 0.8s | ✔ |
| 53 | Recall | Mirror | **Phantom Relay** ✱ | Phantoms strike where the disc turns and where it lands. | Danno | 5 / 0 / 0 / 0 | 50 / 0.8s | ✔ |
| 54 | Recall | Thorn | **Thorn Boomerang** ✱ | Thorns sprout under every enemy the disc cuts and where it lands. | Controllo (danno 9) | 9 / 3.6 / 0 / 0 | 41 / 0.8s | ✔ |
| 55 | Recall | Anchor | **Snare Disc** | The first enemies the disc cuts are rooted. | Controllo (controllo 11.3s) | 0 / 11.3 / 0 / 0 | 38 / 0.8s | ✔ |
| 56 | Recall | Orbit | **Wandering Satellite** ✱ | A core circles the disc’s turning point; another waits where it lands. | Difesa | 3 / 0 / 0 / 0 | 44 / 0.8s | ✔ |
<!-- fusion-table:end -->

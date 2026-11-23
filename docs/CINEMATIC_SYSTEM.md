# ECHOBORN — Cinematic system

Le scene narrative sono **dati**, non codice: una scena è un elenco di passi dichiarativi in `src/story/script.ts`, eseguiti dal **Director** (`src/scenes/Director.ts`) sopra la scena di gioco. Aggiungere una scena non richiede codice nuovo.

## Architettura
| Livello | File | Cosa fa |
|---|---|---|
| Dati | `src/story/script.ts` | Dialoghi (`TALKS`), scene (`SCENES`), Echo Memories (`MEMORIES`), testi del prologo e del finale |
| Stato | `src/story/state.ts` | `save.story`: scene viste, memorie, personaggi incontrati, scelte, ultima scoperta. Scritture idempotenti |
| Obiettivi | `src/story/quests.ts` | Obiettivo principale calcolato dallo stato |
| Posizionamento | `src/story/place.ts` | Dove stanno Lyra e Orren, quali cristalli della memoria compaiono, cosa lascia la scelta finale |
| Simulazione | `src/sim/story.ts` | `StoryNpc`, `MemoryEcho`, `Keepsake` (senza Phaser, testabili) |
| Regia | `src/scenes/Director.ts` | Esegue i passi: camera, attori, fantasmi, sottotitoli, dialoghi, suoni |
| Presentazione | `src/ui/StoryUI.ts`, `src/ui/story.css` | Finestra di dialogo, sottotitoli, bande nere, tinta della memoria, titoli, pulsante Skip |
| Prologo | `src/scenes/PrologueScene.ts` | Scena Phaser dedicata, in un chunk separato |
| Diario | `src/ui/JournalUI.ts` | Obiettivo, ultima scoperta, persone, memorie |

## I passi
Posizioni in tile e durate in secondi.

| Passo | Effetto |
|---|---|
| `wait` | pausa |
| `cam` | la camera scorre fino a (x, y) con easing sinusoidale |
| `follow` | la camera torna sul giocatore, poi gli viene restituita |
| `fade` | schermo nero sì/no |
| `bars` | bande nere del letterbox (nascondono anche l'HUD) |
| `memory` | tinta viola delle Echo Memories |
| `actor` | fa entrare un personaggio (`lyra`, `orren`, `watcher`, `keeper`, `teo`, `child`, `knight`, `villager`, `smith`); con `ghost: true` è un fantasma tremolante |
| `move` | sposta un attore (in parallelo, oppure aspettandolo con `wait: true`) |
| `pose` | fotogramma fisso (per esempio la mano alzata del Watcher) |
| `remove` | dissolve un attore |
| `say` | sottotitolo con il nome di chi parla, durata automatica dalla lunghezza della frase |
| `talk` | dialogo nella finestra con ritratto, opzionalmente con una scelta |
| `sfx`, `music` | suono, cambio di traccia |
| `fx`, `shake` | effetto visivo del mondo, scossa |
| `title` | cartello al centro dello schermo |

**Effetti** (`effects` della scena):
- `meet`: personaggio incontrato;
- `memory`: memoria recuperata;
- `discovery`: ultima scoperta del Diario.

Vengono applicati **all'inizio**, una sola volta, quindi saltare la scena non li perde mai.

## Garanzie
- **Skip** (pulsante in alto a destra, Esc, tocco):
  - porta la scena alla fine applicandone gli effetti;
  - un dialogo **con scelta** non si salta mai oltre la scelta: lo skip si ferma lì.
- **Controllo restituito sempre**: la pulizia sta in un `finally`, quindi anche un errore in un passo:
  - rimuove gli attori, i sottotitoli, le bande e la tinta;
  - restituisce la camera;
  - segna la scena come vista;
  - salva e riattiva l'input.
- **Gioco in pausa**: durante una scena la simulazione non avanza e l'input è disattivato; l'ambiente (particelle, luci) continua a muoversi. Per l'SDK CrazyGames una scena è una pausa del gameplay (`gameplayStop`), come un menu.
- **Una scena alla volta**: le scene si accodano. Il controllo torna al giocatore solo quando non ne resta nessuna.
- **Cambio d'area durante una scena**: `destroy()` salta e pulisce tutto.
- **Pagina chiusa durante una scena**:
  - la scena non risulta vista e si ripete al ritorno, con effetti già applicati e quindi non duplicati;
  - la scelta dell'Ultima Pagina si ripropone al caricamento successivo se non era stata fatta.
- **Interazioni** (`[E]`, tocco su Use) e pausa/Codex sono bloccate durante le scene.

## Dialoghi
- Finestra in basso, con il ritratto nella "lente" d'ottone del Risonatore, la targhetta del nome e il testo progressivo (55 caratteri al secondo; istantaneo con `prefers-reduced-motion`).
- Invio, Spazio, E, J, il clic o il tocco completano la riga, e alla pressione successiva si passa alla riga dopo.
- Esc o il pulsante Skip saltano la conversazione; se è già vista il pulsante lo dice.
- Le scelte si fanno con i pulsanti, con `1`/`2` o col tocco, e vengono salvate subito.
- Lunghezza massima di una riga: 140 caratteri (controllata da un test).

## Cinematiche del Capitolo Uno
| # | Id | Tipo | Durata indicativa |
|---|---|---|---|
| 1 | `scene:prologue` | Prologo (scena dedicata) | ~23 s |
| 2 | `scene:lyra` | Primo incontro con Lyra | ~25 s con il dialogo |
| 3 | `scene:ruins` | Rovine della Crossing | ~20 s |
| 4 | `scene:knight` | Introduzione del Fractured Knight | ~5 s |
| 5 | `scene:watcher.gap`, `scene:watcher.bridge` | Il Watcher | 4–5 s |
| 6 | `scene:archive` | Ingresso nell'arena dell'Archivist | ~15 s |
| 7 | (battute) | Transizioni di fase: Cavaliere e Archivist | sottotitoli di 3 s, il gioco continua |
| 8 | `scene:lastpage`, `scene:end` | Finale e scelta | ~60 s |

Le Echo Memories (6) usano lo stesso sistema: `Director.playMemory()` aggiunge tinta, titolo e ritorno della camera attorno ai passi della memoria.

## Aggiungere una scena
1. Aggiungere i testi con `N('…')` (apostrofo tipografico ’) e le battute in `TALKS`.
2. Aggiungere la scena in `SCENES` con un id stabile `scene:*`.
3. Farla partire da un trigger in `GameScene` (ingresso in un'area, inizio di un incontro, interazione), di solito con `if (!hasSeen(save, id)) this.director.play(SCENES[id])`.
4. Tradurre in `src/i18n/it.ts` (`node tools/i18n-keys.ts --missing`).
5. Test: `tests/story.test.ts` verifica integrità di dialoghi e attori, posizioni calpestabili e idempotenza.

## Porting futuro (PC)
Il sistema non dipende da CrazyGames. La versione PC potrà:
- usare gli stessi dati;
- sostituire i ritratti con illustrazioni a risoluzione maggiore (stessa API `portraitUrl`);
- aggiungere voci registrate come passo `voice` senza cambiare le scene.

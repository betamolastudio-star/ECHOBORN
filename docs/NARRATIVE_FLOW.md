# ECHOBORN — Narrative Flow, Capitolo Uno

Il percorso del giocatore nel Capitolo Uno: cosa succede, dove, che cosa lo fa partire e quale identificativo lo registra nel salvataggio. Il canone è in [STORY_BIBLE.md](STORY_BIBLE.md); il motore delle scene in [CINEMATIC_SYSTEM.md](CINEMATIC_SYSTEM.md).

## Convenzioni
| Prefisso | Cosa identifica |
|---|---|
| `scene:*` | cinematica |
| `talk:*` | dialogo |
| `mem:*` | Echo Memory |
| `quest:*` | obiettivo del capitolo |
| `choice:*` | scelta persistente |

- Tutti gli id stanno in `save.story` e sono stabili: non vanno mai rinominati.
- Un evento con effetti persistenti (ricompensa, sblocco, scelta) è **idempotente**: viene applicato una volta sola anche se la scena si ripete, viene saltata o la pagina si ricarica a metà.
- **Saltare** una scena ne applica comunque tutti gli effetti.

## Ritmo
Regola: tra due interruzioni obbligatorie c'è almeno un combattimento o un'esplorazione libera. I dialoghi obbligatori dei primi 3 minuti sono **zero**: la prima battuta di Lyra arriva dopo il primo combattimento.

| Tempo stimato (nuovo giocatore) | Momento |
|---|---|
| 0:00–0:25 | Prologo (saltabile) |
| 0:25–3:00 | Risveglio, primo Emberling, Ember |
| ~3:00 | Lyra (≈30 s) |
| 3–12 | Prato, varco, Hollow, enigmi, Rootbound (opzionale) |
| 12–25 | Crossing: rovine, Corte, Warden, Cavaliere |
| 25–30 | Rifugio: Orren, Lyra, il Cuore |
| 30–50 | Tre spedizioni (le chiavi) |
| 50–55 | Archivist, scelta, finale |

**Stima di progetto: 40–55 minuti per un nuovo giocatore.** Non è misurata su persone e va validata con i playtest.

## Atto I — The Awakening (Whispering Grove)
| # | Id | Trigger | Contenuto | Obbligatorio |
|---|---|---|---|---|
| 1 | `scene:prologue` | Partita nuova, prima del primo frame di gioco | Quattro quadri: The Last Memory, The Fracture, The Forgotten One, The Awakening. Circa 25 s, saltabile subito, rivedibile dal menu di pausa | sì (saltabile) |
| 2 | `scene:wake` | Fine del prologo | Ilo a terra si rialza, il Risonatore pulsa, si apre il varco. Il controllo passa subito al giocatore | sì (2 s) |
| 3 | `beat:recognized` | Il primo Emberling vede Ilo | L'Emberling si ferma un istante e la fissa, poi attacca. Primo mistero, senza testo | ambientale |
| 4 | `scene:lyra` → `talk:lyra.meet` | Ember ottenuto e passaggio verso il prato | Lyra scende da un masso. 6 battute: legge il nome sull'anello, nota che l'Emberling "si è fermato", si offre di guidare | sì (saltabile) |
| 5 | `mem:grove.lanterns` | Interazione, vicino alla pietra incisa (24,11) | Due fantasmi accendono lanterne. *"Same time tomorrow?" "Same time always."* | no |
| 6 | `scene:watcher.gap` | Ilo si avvicina al varco della Frattura con Blink | Il Watcher dall'altra parte alza la mano un istante prima del salto, poi sparisce | ambientale |
| 7 | `talk:lyra.hollow` | Dopo l'Hollow | Lyra su un tronco: *"Some of them looked at you like they'd lost you once."* Falsa pista: *"Maybe you're older than you look."* | no |
| 8 | `scene:rootbound` | Ingresso nell'arena del Rootbound | Il Sentinel si sveglia attorno all'Albero dei Nomi (5 s) | sì (saltabile) |
| 9 | `mem:grove.names` | Dopo il Rootbound, all'Albero | Nascondino: *"...ten! Ilo, I see you!"* Il Diario annota: "a name on a tree that never grew" | no (ma suggerito) |

## Atto II — The Broken Path (Shattered Crossing)
| # | Id | Trigger | Contenuto |
|---|---|---|---|
| 10 | `scene:ruins` → `talk:lyra.ruins` | Arrivo nella Crossing | La camera scorre sulle rovine dei sette ponti; Lyra: *"Seven cities met here. Now it's seven ways to fall."* Racconta che sua madre scriveva di un "Coro" |
| 11 | `mem:crossing.bell` | Campana spezzata | La campana a metà oscillazione: un istante di città viva, poi il silenzio. Collega il prologo |
| 12 | `mem:crossing.chorus` | Lastra di cristallo (30,32) | Due Custodi discutono: *"If it fails, we lose everything." "If we do nothing, we lose the lower city."* La Frattura non è stata un incidente |
| 13 | `scene:knight` | Ingresso nell'arena del Cavaliere | Il Cavaliere ripete un affondo nel vuoto, poi si volta: *"Hold the line."* |
| 14 | (barks) | Fase 2 del Cavaliere | *"...no. That isn't how it ended."* La sequenza degli attacchi cambia |
| 15 | `mem:crossing.bridge` | Dopo la sconfitta, automatica | Il ponte: profughi, Teo avvolge la sciarpa al collo della bambina, Hale: *"Keep it lit."* Il Diario: "the scarf" |
| 16 | `scene:watcher.bridge` | Fine della memoria | Il Watcher dove stava la bambina; si dissolve |

## Atto III — The Last Archive (Hollow Refuge e Stacks)
| # | Id | Trigger | Contenuto |
|---|---|---|---|
| 17 | `talk:orren.meet` | Prima volta alla Forgia | Orren esamina il Risonatore: *"That's my mark. I don't remember making it."* Spiega l'ordine degli echi a modo suo |
| 18 | `talk:lyra.refuge` | Lyra nel Rifugio (dopo 17) | Riconosce la sciarpa senza sapere perché. Confessa il nome: Teo |
| 19 | `mem:refuge.first` | Ai piedi del Cuore | La prima notte del Rifugio: Orren giovane che accende il Cuore |
| 20 | `quest:keys` | — | Tre Memory Keys dalle spedizioni (sistema esistente). Ogni chiave porta una battuta di Lyra o Orren |
| 21 | `talk:orren.keys` | Tre chiavi | Orren racconta il Risonatore del Coro: il suo rimpianto |
| 22 | `scene:archive` | Ingresso nell'arena | L'Archivist: *"You carry a future that was not kept."* |
| 23 | (barks) | Inizio fase 1 / 2 / 3 | *"Every action leaves a consequence."* / *"You cannot restore what never was."* / *"Do you even remember who you were?"* |

## Atto IV — The Choice of Memory
| # | Id | Trigger | Contenuto |
|---|---|---|---|
| 24 | `scene:lastpage` | Archivist sconfitto | Vael parla con la sua voce: chi era, perché ha agito, l'Ultima Pagina |
| 25 | `choice:memory` | Dentro la scena | **Remember** (`keep`) / **Let it rest** (`seal`) |
| 26 | `scene:mend` | Ritorno al Rifugio | Il Cuore si ricompone (vena viola o limpido); appare la lanterna o il leggio; annuncio delle Fractured Expeditions (sistema esistente) |
| 27 | `scene:end` | Dopo il 26 | "Chapter One — The Forgotten Futures". Il Watcher sul tetto. L'ultimo scaffale: *"Ilo — entry two: not yet written."* |
| 28 | `talk:lyra.after` / `talk:orren.after` | Nel Rifugio, dopo la fine | Battute diverse secondo `choice:memory` |

## Obiettivo principale (Diario)
Calcolato dallo stato, non scritto nelle scene (`src/story/quests.ts`):
1. `quest:wake`: *Find out where the light leads* (fino a Ember).
2. `quest:grove`: *Cross the Whispering Grove*.
3. `quest:crossing`: *Find a way through the Shattered Crossing*.
4. `quest:knight`: *Face the knight on the bridge* (dopo la Corte).
5. `quest:refuge`: *Climb to the Hollow Refuge*.
6. `quest:orren`: *Show the Resonator to the artificer at the Forge*.
7. `quest:keys`: *Recover the three Memory Keys ({n}/3)*.
8. `quest:archive`: *Enter the Archive and face the Archivist*.
9. `quest:done`: *Chapter One complete. The Fracture is still open.*

## Chi non segue la storia
- Le spedizioni restano accessibili come prima.
- Tutte le scene sono saltabili; i dialoghi già visti si saltano con un tasto.
- Le Echo Memories non obbligatorie restano tali.

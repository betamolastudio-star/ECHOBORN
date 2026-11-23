# ECHOBORN — Soundtrack plan

## 1. Stato reale
La musica del gioco è **sintetizzata in tempo reale** con WebAudio (`src/audio/Audio.ts`): oscillatori, filtri, rumore e un delay, guidati da tabelle di note scritte a mano. Non ci sono file audio, né campioni, né musica di terzi.

| Cosa | Stato |
|---|---|
| Leitmotiv di ECHOBORN | ✅ composto e integrato in 6 tracce |
| Tracce di area (Grove, Crossing, Rifugio, spedizioni) | ✅ bozze sintetizzate e funzionanti |
| Main Theme, "A Memory Remains" | ✅ bozze sintetizzate e funzionanti (Fase 6) |
| Archivist a tre livelli | ✅ tre livelli che cambiano a inizio battuta |
| Musica dinamica (esplorazione, combattimento, boss) | ✅ strati a volume variabile, senza riavvii |
| Arrangiamento con pianoforte, archi, campionati | ⛔ **non prodotto** |
| Mix e master professionali | ⛔ **non prodotti** |

**Queste tracce sono bozze, non una colonna sonora professionale.** Servono a dare al gioco una voce coerente e a fissare temi, armonie e strutture che un compositore può arrangiare. Nessuna persona le ha ancora valutate all'ascolto (vedi `docs/PLAYTEST_RESULTS.md`).

## 2. Il tema: *the Echo motif*
Cinque note, poi un ritorno:

```
A4  D5  E5  F5 | E5  —  D5  —
(la re  mi  fa | mi     re)
```

- **Forma**: salita di quarta, due passi, poi ricaduta. La frase sembra una domanda che non si chiude.
- **L'eco**: nei brani narrativi ogni nota della melodia torna **tre ottavi dopo, un'ottava sotto, a circa il 38% del volume**. È la firma sonora del gioco: la musica letteralmente ricorda sé stessa, come gli Echi.
- **Diritti**: melodia originale scritta per ECHOBORN. Non deriva da altri giochi, film o brani noti.

### Le sue forme
| Brano | Tonalità | Forma del motivo | Carattere |
|---|---|---|---|
| Main Theme | Re minore → Fa | Intero, poi spinto fino al La alto; si chiude su Do♯ (sensibile) e ricomincia | Malinconico che si apre alla speranza |
| Whispering Grove | Re dorico | Intero e quieto, nelle prime due battute | Naturale, non invadente |
| Shattered Crossing | Mi frigio | Con la seconda abbassata (Si–Mi–Fa–Sol) | Instabile, "fuori tempo" |
| Hollow Refuge | Fa maggiore | Trasposto (Do–Fa–Sol–La), con eco | Casa, ritorno |
| The Archivist, fase 3 | La minore | Allargato su due ottave, contro l'organo | Culmine, il tema che si ribella |
| A Memory Remains | Fa maggiore | Incompleto: l'ultima battuta resta sul Sol sopra un accordo sospeso | Delicato, non risolto |

## 3. Cue sheet (quello che suona nel gioco oggi)
| Id | Brano | Dove | Tempo | Strumentazione sintetica |
|---|---|---|---|---|
| `theme` | ECHOBORN Main Theme | Prologo | 76 bpm, 8 battute ×2 | Pad sinusoidale, lead triangolare (simile a un pianoforte), arpeggio "arpa", eco |
| `grove` | Whispering Grove | Whispering Grove | 92 bpm | Pad triangolare, lead quadro filtrato, shaker morbido |
| `crossing` | Shattered Crossing | Shattered Crossing | 84 bpm | Voci larghe e fredde, frigio |
| `refuge` | Hollow Refuge | Rifugio | 72 bpm | Ninna nanna, carillon, eco |
| `expedition` | Fractured Expeditions | Spedizioni | 108 bpm | Lead quadro, dorico |
| `archivist` | The Archivist | Stacks | 96 bpm | Organo a dente di sega su un basso "battito"; tre livelli |
| `memory` | A Memory Remains | Echo Memories (tinta), Ultima Pagina, finale | 62 bpm | Carillon sinusoidale, pad lungo, eco |

**Strati dinamici** (su ogni traccia): esplorazione → combattimento (arpeggio, cassa, rullante) → boss (ostinato grave, colpi). Il passaggio è una dissolvenza di volume e non riavvia mai il brano.

**Archivist**:
- **fase 1**: misteriosa, strato boss al 35%;
- **fase 2**: entrano rullante e tom;
- **fase 3**: la melodia diventa il tema principale in La minore.

Ogni cambio avviene solo a inizio battuta (`setBossPhase`).

## 4. Specifiche per un compositore (arrangiamento definitivo)
Da consegnare per brano: un loop senza stacchi in WAV 48 kHz 24 bit, più OGG/MP3 per il web; stem separati per gli strati dinamici.

| Brano | Durata del loop | Strumenti | Note |
|---|---|---|---|
| Main Theme | 1:30–2:00 + versione da 25 s per il prologo | Pianoforte, archi (quartetto che cresce), celesta o campanelli, synth pad leggero | Apertura col solo pianoforte; il motivo passa agli archi a metà; il finale resta sospeso |
| Whispering Grove | 2:00–3:00 | Chitarra o arpa, flauto, pad ambientale, percussioni di legno | Bassa densità: per sessioni lunghe |
| Hollow Refuge | 2:00 | Carillon, pianoforte, violoncello, fisarmonica lontana | Il motivo in Fa, con calore |
| Shattered Crossing | 2:00 | Celesta e vetri, archi in armonici, percussioni irregolari (7/8 o 5/4 a tratti) | Il motivo con la seconda abbassata |
| The Archivist | 3 stem sincronizzati (stesso tempo e tonalità) | Organo, coro (vocali, nessun testo), timpani, ottoni gravi | Lo stem 3 porta il motivo intero agli ottoni |
| A Memory Remains | 1:30 | Pianoforte solo, archi in pianissimo, eco reale (delay) | Finisce sul Sol, senza risoluzione |
| Stinger | 3–6 s ciascuno | — | Echo Memory (apertura), vittoria, sconfitta, scoperta di una fusione |

**Vincoli tecnici**:
- download iniziale piccolo: i brani si caricano **dopo** l'avvio, a richiesta per area, mai prima del primo gameplay;
- loop senza stacchi (punti di loop indicati);
- loudness intorno a −16 LUFS integrati, picchi a −1 dBTP;
- l'audio non deve mai suonare prima di un'interazione (policy dei browser), e il muto di CrazyGames resta prioritario.

**Diritti**: contratto di cessione o licenza commerciale esclusiva, che copra web, PC (Steam, itch.io) e trailer. Niente librerie senza licenza verificabile. Se si usano generatori audio, conservare termini di licenza e prova della generazione per ogni brano.

## 5. Sound design (Fase 6)
Nuovi effetti sintetizzati:
- `bell`: campana di bronzo con parziali inarmoniche;
- `freeze`: il tempo che si ferma;
- `wind`: vento, rumore filtrato in loop;
- `memory`: apertura di una Echo Memory;
- `talk`: battito leggero, riservato ai dialoghi.

Restano da fare, e sono elencati nei problemi aperti del report:
- passi su materiali diversi;
- fruscio dei tessuti;
- varianti degli attacchi.

## 6. Volumi
Le impostazioni hanno cursori separati per **musica** ed **effetti**. Non c'è doppiaggio, quindi non serve un cursore per la voce; se in futuro arrivasse un narratore, andrà aggiunto un bus `voice` in `Audio.ts`.

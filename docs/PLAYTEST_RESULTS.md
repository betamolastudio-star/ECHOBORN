# ECHOBORN — Playtest umani

## Stato
**Nessun playtest umano è stato ancora eseguito.** In questa fase non avevo accesso a tester esterni al progetto. Qui sotto ci sono la procedura pronta all'uso e il modulo da compilare. I risultati andranno aggiunti in fondo solo quando saranno raccolti davvero; nessun dato è stato inventato.

## Obiettivo
Misurare con persone reali il tempo di gioco per sessione, cioè la media e la mediana rispetto all'obiettivo dei 15 minuti, e capire dove i giocatori si confondono o smettono.

## Partecipanti
- Almeno 5 persone **esterne al progetto**, che non conoscono ECHOBORN.
- Possibilmente un misto di dispositivi: almeno 2 desktop e 1 smartphone.
- Il consenso alla registrazione dello schermo e delle risposte va chiesto prima.

## Preparazione (per ogni tester)
1. Una build di produzione servita via HTTP, o la build caricata come bozza su CrazyGames se disponibile.
2. Un browser pulito, cioè una finestra in incognito, così parte una **nuova partita**.
3. Se il tester acconsente: registrazione dello schermo (OBS o lo strumento del sistema).
4. **Non spiegare nulla del gioco.** Dire solo: "Gioca quanto vuoi. Quando ti viene voglia di smettere, smetti. Pensa ad alta voce se ti va."
5. Il facilitatore non risponde a domande sul gioco durante la sessione: annota invece la domanda.

## Cosa annotare (modulo per tester)
| Campo | Come si misura |
|---|---|
| Dispositivo e browser | — |
| Tempo totale di gioco | cronometro, oppure `echobornTelemetry.current().playSeconds` dalla console a fine sessione (tempo attivo, menu esclusi) |
| Tempo nei menu | `echobornTelemetry.current().menuSeconds` |
| Primo movimento, primo colpo, primo Eco, prima fusione | `echobornTelemetry.current().milestones` (secondi dall'avvio della pagina) |
| Morti e ritentativi | `deaths`, `retries` |
| Fusioni provate | `fusionsTried` |
| Spedizioni iniziate e completate | `expeditions` |
| Momenti di confusione | nota del facilitatore con il minuto |
| Bug | nota con il minuto e uno screenshot |
| Momento in cui smette, e perché | il campo `exitPoint` riporta area e obiettivo, più la nota del facilitatore |
| Rigiocherebbe? | domanda 5 qui sotto |

Esportazione completa a fine sessione, dalla console del browser:
```js
copy(echobornTelemetry.export())
```
I dati restano locali: nessun dato personale, nessun invio a server.

## Questionario (a fine sessione)
1. Quanto ti sei divertito, da 1 a 10?
2. Hai capito subito come si gioca? (sì / più o meno / no; se no, cosa non era chiaro?)
3. Qual è stata la parte più interessante?
4. Cosa ti ha annoiato o confuso?
5. Giocheresti di nuovo spontaneamente? (sì / forse / no)

## Analisi
- Calcolare **media e mediana** del tempo attivo di gioco. Con 5 persone la mediana è più affidabile della media.
- Non trarre conclusioni definitive da 5 sessioni: servono a trovare problemi, non a stimare le metriche del Basic Launch.
- Per ogni momento di abbandono, guardare `exitPoint` e le note: è successo durante un combattimento? dopo una sconfitta? in un menu? dopo un obiettivo poco chiaro?
- **Se la mediana è sotto i 15 minuti**, cause possibili da verificare nell'ordine:
  1. primo minuto lento o confuso (milestone `firstEcho` e `firstFusion` alte);
  2. stanze delle spedizioni troppo difficili (morti concentrate nelle stanze 1–2);
  3. obiettivo successivo poco chiaro nel Rifugio (abbandono vicino al Tavolo).

  Le correzioni vanno cercate nel ritmo e nella chiarezza, mai allungando artificialmente le spedizioni.

## Risultati
*Nessuno ancora: da compilare dopo i playtest reali.*

| # | Dispositivo | Tempo attivo | Prima fusione (s) | Morti | Smette quando | Voto 1–10 | Rigioca |
|---|---|---|---|---|---|---|---|
| 1 | | | | | | | |
| 2 | | | | | | | |
| 3 | | | | | | | |
| 4 | | | | | | | |
| 5 | | | | | | | |

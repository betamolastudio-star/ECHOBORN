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

## Capitolo Uno: checklist narrativa (Fase 6)
Si aggiunge alla procedura sopra. Il giocatore parte da una partita nuova, così vede il prologo.

**Durante la sessione**, il facilitatore annota con il minuto:
1. Se il prologo viene saltato, e dopo quanti secondi.
2. Se una scena o un dialogo viene saltato, quale.
3. Le reazioni alla memoria del ponte ("Keep It Lit") e alla scelta finale.
4. Quante Echo Memories facoltative trova il giocatore da solo, su 6.
5. Se il giocatore apre il Diario, e quando.

**Dalla console**, a fine sessione:
```js
echobornTelemetry.current().milestones   // tempi di gioco
JSON.parse(localStorage['echoborn.save.v1']).story   // scene viste, memorie, scelta
```

**Domande finali** (da 1 a 5, più una frase):
1. Sapresti raccontare in due frasi cosa è successo al mondo?
2. Chi è Ilo, secondo te?
3. Quale personaggio ricordi, e perché?
4. Le scene erano troppo lunghe, giuste o troppo brevi? Le hai saltate?
5. C'è stato un momento che ti ha colpito?
6. La musica: la ricordi? Ti ha accompagnato o ti ha stancato?
7. L'Archivist ti è sembrato un cattivo, o qualcosa di diverso?
8. Cosa hai scelto alla fine, e perché?
9. Vorresti sapere cosa succede nel Capitolo Due?

**Da misurare**: durata totale fino alla fine del capitolo (obiettivo di progetto: 30–45 minuti), con media e mediana.

## Esplorazione e segreti: protocollo (Fase 7)
Serve a capire se i nuovi dettagli fanno davvero venire voglia di esplorare. Le regole:
- **Nessun risultato viene inventato.**
- **Il tempo passato a cercare un oggetto introvabile non conta come coinvolgimento.**

**Preparazione**
- Partita nuova, oppure un salvataggio subito dopo il Cavaliere per chi ha già giocato il capitolo.
- Nessun suggerimento sui segreti: si dice solo «gioca come vuoi».
- Telemetria di sviluppo attiva (`?debug=1`). Il riepilogo di fine sessione ha già le tappe `firstSecret`, `firstRelic`, `firstEgg`, `ninthEcho` e `firstReplay`.

**Cosa annotare, per ogni tester**
| Domanda | Come si misura |
|---|---|
| Quanti segreti trova da solo? | `save.world.secrets` a fine sessione, contando solo quelli trovati senza aiuto |
| Quali indizi capisce? | Per ogni segreto trovato: «come hai capito che c'era qualcosa?», risposta testuale. Per quelli visti e lasciati: «cosa pensavi che fosse?» |
| Quali enigmi frustrano? | Più di 3 tentativi sbagliati di fila (pietre, funghi, bracieri, organo), oppure più di 2 minuti fermo vicino a un indizio senza risolverlo, oppure abbandono dichiarato |
| Quanto tempo esplora? | Tempo fuori dal sentiero principale: dagli spostamenti nelle aree segrete annotati dall'osservatore, non dal tempo totale |
| Torna nelle aree precedenti? | Ritorni volontari nella Grove o nella Crossing dopo averle lasciate (`save.world.visits`). Cercare il perché: lo Stagno Silenzioso e il Ponte Spezzato richiedono Echi presi più avanti |
| Guarda le cinematiche facoltative? | Per pioggia, cena, Osservatore, rimpianto, visione e mondo ricordato: guardata tutta, saltata (dopo quanti secondi) o rivista dall'Archivio |
| Il Nono Eco interessa? | Quanti indizi raccoglie, se apre il Sigillo, e cosa risponde a «cosa pensi sia il nono eco?» |
| Cosa ricorda? | A 24 ore: «raccontami una cosa che hai scoperto». Va bene qualsiasi risposta: conta se ne ricorda almeno una, e quale |

**Segnali d'allarme da correggere subito**
- Un segreto che nessuno trova in 5 sessioni: l'indizio va reso più visibile, non la soluzione più facile.
- Un segreto trovato da tutti in un minuto: non è un segreto, è il percorso.
- Qualcuno che scambia un oggetto decorativo per un enigma e ci perde più di 2 minuti: va reso meno ambiguo.

## Risultati
*Nessuno ancora: da compilare dopo i playtest reali.*

| # | Dispositivo | Tempo attivo | Prima fusione (s) | Morti | Smette quando | Voto 1–10 | Rigioca |
|---|---|---|---|---|---|---|---|
| 1 | | | | | | | |
| 2 | | | | | | | |
| 3 | | | | | | | |
| 4 | | | | | | | |
| 5 | | | | | | | |

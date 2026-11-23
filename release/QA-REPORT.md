# ECHOBORN — QA report (release candidate)

Riepilogo per chi carica il gioco. Dettagli completi: [docs/QA.md](../docs/QA.md) e [docs/PHASE5_REPORT.md](../docs/PHASE5_REPORT.md).

**Verdetto: CONDITIONALLY READY.** Il gioco è stabile nei test e i materiali sono pronti. Mancano verifiche che non si potevano fare in questo ambiente: playtest umani, hardware reale, anteprima del portale.

## Verificato
| Area | Esito |
|---|---|
| Test logici | 116/116, typecheck pulito, build riuscita |
| Partita nuova → Grove → Crossing → Rifugio → spedizione (bot, input reali) | completata, con assist QA dichiarati su alcuni combattimenti |
| Archivist → finale → Challenge Mode | completati (salvataggio fixture, Archivist vinto con assist) |
| Tre modalità di spedizione | sempre completabili |
| Salvataggio, ripresa, salvataggio corrotto | conservati e recuperati |
| Touch a 800×450 | pulsanti, stick, Strike, Echo, finestre |
| Sei misure CrazyGames | leggibili, WebGL, nessun errore |
| Zip estratto e servito come sito statico | si avvia, 0 errori, 0 richieste fallite (`package-check.json`) |
| Errori di console in tutti i run | 0 |
| P0/P1 aperti noti | nessuno |

## Non verificato
- Playtest umani: difficoltà, primo minuto, durata di sessione.
- Smartphone, GPU desktop, Safari/iOS, Edge.
- SDK reale su crazygames.com, compressione del portale, "Progress Save".

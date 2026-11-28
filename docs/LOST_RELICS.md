# ECHOBORN — Lost Relics (Fase 7)

Le **Lost Relics** sono piccoli oggetti provenienti da momenti che la Frattura ha cancellato.

**Caratteristiche comuni**:
- Ognuna ha un nome originale, uno sprite riconoscibile (14×14, generato in codice), una descrizione breve, un luogo coerente, una piccola storia e un collegamento narrativo.
- Lo stato di raccolta è persistente (`save.world.relics`).
- Raccoglierle è facoltativo: la campagna si completa senza nessuna reliquia.

**Dove sono definite**:
- Dati: `src/secrets/data.ts` (`RELICS`).
- Posizioni e condizioni: `src/secrets/layout.ts`.
- Icone: `src/art/secrets.ts` (frame `r_<id>`).

## La collezione (12) e il manufatto unico (1)

| # | ID | Nome | Area | Luogo | Come si ottiene | Collegamento | Catena |
|---|---|---|---|---|---|---|---|
| 1 | `relic:toy.lantern` | Carved Toy Lantern | Grove | Dentro l'Albero Cavo | Brace sulla lanterna della camera, poi la memoria *The Boy in the Tree* | La famiglia della Capitana (Bram) | Keep It Lit |
| 2 | `relic:glass.bell` | Little Glass Bell | Grove | Radura dei Fuochi Fatui | Seguire il fuoco fatuo fino alla radura | Il fuoco fatuo | — |
| 3 | `relic:compass` | Explorer's Compass | Grove | Campo Dimenticato | Frugare nello zaino dell'esploratrice | L'Osservatore | — |
| 4 | `relic:nine.coin` | Nine-Notched Coin | Grove | Cella delle Tre Pietre | Toccare le pietre nell'ordine tracciato | Il Nono Eco | — |
| 5 | `relic:moon.ring` | Crystal Ring | Grove | Grotta oltre lo Stagno Silenzioso | Ancora sul riflesso del ponte | Hollowmere | — |
| 6 | `relic:chipped.cup` | Chipped Cup | Crossing | La casa della cena sospesa | Cristallo sulla tavola (cinematica *The Last Dinner*) | La famiglia a tavola | — |
| 7 | `relic:pocket.watch` | Stopped Pocket Watch | Crossing | La stanza dell'orologio | Richiamo sugli ingranaggi | Il Nono Eco | — |
| 8 | `relic:bridge.whistle` | Bridge Whistle | Crossing | L'armatura vuota | Riconoscere lo stemma dopo la memoria del ponte | Capitana Sera Hale | Keep It Lit |
| 9 | `relic:torn.photo` | Half a Photograph | Crossing | La statua delle Quattro Lampade | Accendere le 4 lampade in un solo giro d'Orbita | Velmara prima della Frattura | — |
| 10 | `relic:figurine` | Little Knight Figurine | Rifugio | L'isolotto dello stagno | Balzo sulla striscia d'acqua sottile | Capitana Sera Hale | — |
| 11 | `relic:unsent.letter` | Unsent Letter | Rifugio | La Casa Vuota | Riportare 5 delle 8 memorie della casa | La famiglia della Capitana | Keep It Lit |
| 12 | `relic:blueprint` | Unfinished Blueprint | Rifugio | Il cassetto di Orren | Aprirlo dopo la confessione di Orren | Orren e l'anello di Ilo | — |
| ★ | `relic:ninth.chord` | The Ninth Chord | Rifugio | La Camera Dimenticata | Risolvere il Nono Eco | Il Nono Eco | — |

## Le storie, in breve
Testi completi e definitivi in inglese, con adattamento italiano, in `src/secrets/data.ts`.
- **Carved Toy Lantern**: Bram l'ha lasciata nell'albero perché la madre trovasse la strada di casa dopo la nona campana.
- **Little Glass Bell**: suona da sola quando qualcuno si è perso; i fuochi fatui le stanno intorno.
- **Explorer's Compass**: indica chiunque ti stia guardando, non il nord. Ha cominciato a girare la notte in cui una figura incappucciata è passata dal campo.
- **Nine-Notched Coin**: i custodi pagavano i cantori con monete a otto tacche; questa ne ha nove, una limata.
- **Crystal Ring**: guardato attraverso, lo stagno mostra di nuovo il ponte; chi lo costruì aspettava qualcuno sull'altra riva.
- **Chipped Cup**: posata un secondo prima della Frattura; da allora sta per essere sollevata.
- **Stopped Pocket Watch**: ferma a un minuto dalle nove, l'ora in cui il Coro avrebbe cantato.
- **Bridge Whistle**: tre note brevi volevano dire «tutti di là»; la Capitana non le suonò mai.
- **Half a Photograph**: il giorno in cui aprirono il settimo ponte. «Tieni la tua metà, io terrò la mia.» Nel Rifugio c'è l'altra metà.
- **Little Knight Figurine**: un cavaliere con una lanterna al posto della spada, dipinto del blu dello stemma della Capitana.
- **Unsent Letter**: «Bram ha nascosto la sua lanterna e non vuole dirmi dove. Torna a casa dopo la nona campana. — M.»
- **Unfinished Blueprint**: un Risonatore a misura del dito di un bambino. Orren quella notte ne disegnò due e ricorda di averne finito uno.
- **The Ninth Chord**: per un istante ha mostrato un mondo senza Frattura, poi ha taciuto, «come se qualcuno gliel'avesse ordinato».

## Nell'Archivio
La sezione **Collezione** si trova in due punti: nel Memory Archive del Rifugio (schede *Lost Relics*, *Secrets*, *Replays*) e dal Diario (pulsante *Collection*), così si consulta anche fuori dal Rifugio.
- **Reliquie raccolte**: icona, nome, descrizione, provenienza, collegamento narrativo e storia.
- **Reliquie mancanti**: «???», l'area e un **indizio graduale**. L'indizio compare solo dopo un certo numero di reliquie raccolte (`hintAfter`, da 0 a 4); prima si legge «Not found yet». Le posizioni non sono mai rivelate subito.
- **Progresso**: «{a} of {b} recovered» nella collezione, «Lost Relics {a}/{b}» nel Diario.
- **Notifica**: alla raccolta un avviso discreto («Lost Relic, 3 of 12»), in coda con quelli di segreti e misteri. Non interrompe mai il gioco e non chiama `happytime`, come chiede la documentazione di CrazyGames per gli oggetti raccolti.

## Verifiche
- **Unicità**: una reliquia non si ottiene due volte. Coperto da test: secondo tentativo, ricaricamento, memoria interrotta.
- **Posizioni**: ogni reliquia sta su terreno raggiungibile a puzzle risolto, e le reliquie nascoste non si raggiungono prima. Verificato con test di raggiungibilità sulle mappe vere.
- **Playwright sul gioco reale**: raccolta e persistenza dopo il ricaricamento verificate per *Carved Toy Lantern* con input reali, e per *Chipped Cup*, *Unfinished Blueprint* e *The Ninth Chord*.
- **Non verificate in Playwright**: le altre otto. Hanno test logici e screenshot del luogo.

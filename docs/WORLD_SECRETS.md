# ECHOBORN — Segreti del mondo (Fase 7)

Registro di tutti i segreti, gli easter egg e i misteri della Fase 7, con lo stato reale di implementazione e di test.

- **Fonte dei dati**:
  - `src/secrets/data.ts`: nomi, testi, indizi graduali;
  - `src/secrets/layout.ts`: posizioni e condizioni;
  - `src/secrets/engine.ts`: cosa succede.
- **Coordinate**: in tile (x, y).
- **Testi di gioco**: in inglese, con adattamento italiano completo.

**Legenda dei test**:
- **U**: test logico in `tests/secrets.test.ts` (Node, mappa e simulazione reali);
- **R**: raggiungibilità verificata con una visita in ampiezza sulla mappa vera, prima e dopo la soluzione;
- **E**: Playwright sul gioco reale (`tools/e2e-secrets.mjs`);
  - *input reali* = tastiera e mouse;
  - *fixture* = salvataggio preparato o evento del motore al posto di un lancio d'Eco di precisione che il bot non riesce a mirare in tempo;
- **V**: screenshot controllato a vista (`tools/secretshot.mjs`, `tools/filmstrip.mjs`).

Implementazione: ✅ funziona nel gioco. Nessuna voce di questa tabella esiste solo come dato.

## Whispering Grove

| ID | Nome | Cat. | Liv. | Posizione | Condizione | Indizio | Soluzione | Ricompensa | Impl. | Test |
|---|---|---|---|---|---|---|---|---|---|---|
| `sec:grove.roots` | The Dry Roots | segreto | 1 | Cavità (5–7, 43–44) a sud della radura del risveglio; radici a (6, 42) | Brace | La cavità si vede dietro radici secche simili ai rovi già bruciati | Brace sulle radici | Disegno di un bambino (indizio sull'Albero Cavo e sulla Capitana), scatola con 15 Schegge (una volta), 5 Schegge | ✅ | U, R, V |
| `sec:grove.hollowtree` | The Hollow Tree | segreto | 2 | Fessura tra le radici del grande albero (12, 31–32), camera (11–15, 29–30) | Brace | L'albero più grande della Grove, sopra il punto del risveglio; la fessura scura alla base; una lanterna spenta dentro | Entrare, leggere il diario, Brace sulla lanterna → memoria *The Boy in the Tree* → la lanterna giocattolo diventa raccoglibile | Lost Relic *Carved Toy Lantern*, Echo Memory, primo passo della catena *Keep It Lit*, alberello nel Rifugio | ✅ | U, R, **E input reali** (entrata, diario, Brace mirata, memoria, reliquia, ricarica), V |
| `sec:grove.wisp` | The Following Wisp | segreto | 1 | Parte da uno di 3 punti (radura della brace, prato, radura del risveglio) secondo `visite % 3`; arriva alla Radura dei Fuochi Fatui (4–11, 4–8) | Brace posseduta | Una luce timida al bordo di una radura; se la si colpisce scompare senza penalità | Seguirla senza attaccarla: aspetta se si resta indietro | Fiori che si aprono (cambiamento persistente), Lost Relic *Little Glass Bell* | ✅ | U (3 punti diversi, percorso fino all'arrivo, reliquia), V |
| `sec:grove.camp` | The Forgotten Camp | segreto | 1 | Radura a est della conca (55–64, 17–23) | — | Un sentiero che si dirada verso est; tenda, falò spento, impronte | Leggere il diario, frugare nello zaino, la Echo Memory dell'esploratrice | Lost Relic *Explorer's Compass*, Echo Memory *The Explorer* (indizio sull'Osservatore) | ✅ | U, R, V |
| `sec:grove.stones` | The Three Stones | segreto | 2 | Radura (29–37, 4–8) a ovest delle piastre gemelle; cella (25–27, 4–6) dietro una lastra (28, 5) | — | Dalla pietra che guarda (33, 8) le tre incisioni si uniscono tracciate linea per linea (A → C → B) e formano una stella | Toccare le pietre nell'ordine tracciato (un errore le spegne, senza penalità) | Apre la cella: incisione della stella a nove punte (**indizio 1 del Nono Eco**), Lost Relic *Nine-Notched Coin* | ✅ | U (ordine giusto, errore, apertura, indizio), R, V |
| `sec:grove.pond` | The Silent Pond | segreto | 2 | Stagno (35–41, 32–36) tra la pozza tranquilla e una grotta (32–34, 33–35) | Ancora (si ottiene nella Crossing: invita a tornare) | Ogni 7 s la superficie riflette per circa 2,4 s un ponte che non c'è; una pietra sulla riva lo dice | Ancora mentre il riflesso è visibile | Il ponte resta per sempre; grotta con un'incisione e la Lost Relic *Crystal Ring* | ✅ | U (solo durante il riflesso, persistenza al ricaricamento), R, V |
| `sec:grove.stilled` | The Stilled Stones | segreto | 1 | Stagnetto (12–16, 39–41) vicino alla radura del risveglio; pietre in (14, 39–41); nascondiglio (12–16, 42–44) | Sentinella Radicata sconfitta | Pietre sospese che tremano sopra l'acqua, tinte di viola; il nascondiglio si intravede oltre lo stagno | Tornare dopo il boss: le anomalie si attenuano e le pietre si posano in un sentiero | «Il posto di Ilo», scatola con 15 Schegge (una volta), commento di Lyra | ✅ | U (prima e dopo il boss, dal vivo e dopo il caricamento), R, **E input reali** (prima l'acqua blocca, dopo si cammina sulle pietre fino al nascondiglio), V |
| `egg:mushrooms` | The Dancing Mushrooms | easter egg | 2 | Radura (18–29, 31–38) a sud del prato; 5 funghi a 5 tile l'uno dall'altro | Impulso | Ceppo inciso con cinque tacche dalla più corta alla più lunga: «svegliali con gentilezza, il più piccolo per primo» | Impulso su ciascun fungo dal più basso al più alto | Danza sincronizzata con motivo originale, 15 Schegge | ✅ | U, **E fixture**, V |
| `egg:guardian` | The Sleeping Guardian | easter egg | 1 | Nicchia (62–73, 42–44) dietro un muretto di roccia a sud del Bosco delle Radici | — | Russare udibile vicino e "zZ" visibili; tre oggetti rumorosi davanti al muretto | Suonare il campanello, scuotere la campanula, lanciare le ghiande | La creatura si sveglia, starnutisce foglie e torna a dormire; sciarpa *Mossback* | ✅ | **E fixture**, V |
| `egg:workshop` | The Unfinished Corner | easter egg | 3 (molto difficile) | Sentiero cieco a est del santuario (49–58, 8), muro di foresta "incompiuta" (59–60, 7–9), stanza (61–67, 6–10) nascosta sotto la chioma | Balzo (Blink) | Un sentiero che non porta da nessuna parte e un cartello ironico; la foresta lì ha una griglia di costruzione visibile | Balzo attraverso la foresta incompiuta | Stanza dei creatori con la frase *"Even worlds made of memories begin as a single idea."*, sciarpa *Sketch*, 10 Schegge | ✅ | U (ingresso, regalo una volta), R (solo con Balzo), V |

## Shattered Crossing

| ID | Nome | Cat. | Liv. | Posizione | Condizione | Indizio | Soluzione | Ricompensa | Impl. | Test |
|---|---|---|---|---|---|---|---|---|---|---|
| `sec:crossing.dinner` | The Frozen Dinner | segreto | 1 | Casa in rovina sull'isola a est della piazza d'arrivo (41–49, 43–47) | — | Tavola apparecchiata, sedie e piatti sospesi nell'istante fermo, finestra di luce viola | Cristallo sulla tavola → cinematica *The Last Dinner* | Lost Relic *Chipped Cup*, Echo Memory | ✅ | **E input reali** (E sul cristallo, memoria, reliquia), V |
| `sec:crossing.armor` | The Empty Armour | segreto | 3 | Corte delle Sentinelle (26, 17) | Echo Memory del ponte (*Keep It Lit*, dopo il Cavaliere) | La prima volta «non succede niente»; dopo la memoria del ponte si riconosce lo stemma della Capitana | Interagire di nuovo dopo la memoria | Memoria *Before the Watch* (la Capitana e il figlio Bram), Lost Relic *Bridge Whistle* | ✅ | U, R, V |
| `sec:crossing.clock` | The Clock That Never Moves | segreto | 2 | Isola a ovest della piazza (16–22, 43–47), stanza (10–13, 44–46) dietro una porta murata (15, 45) | Richiamo | Il quadrante fermo a un minuto dalle nove; gli altri 5 orologi della Crossing segnano ore diverse; ingranaggi visibili sotto | Disco di Richiamo sugli ingranaggi | L'orologio riparte, la porta si apre: Echo Memory *The Ninth Hour*, pagina dello spartito (**indizio 2 del Nono Eco**), Lost Relic *Stopped Pocket Watch* | ✅ | U, R, V |
| `sec:crossing.orbit` | The Four Lamps | segreto | 2 | Rovine delle falene: anello al suolo (36, 30), statua (36, 28) | Orbita | Quattro cristalli disposti esattamente al raggio dei nuclei d'Orbita; tavoletta della danzatrice che gira | Stare al centro e lanciare Orbita: i nuclei toccano le 4 lampade entro 6 s | La statua apre la mano: Lost Relic *Half a Photograph* | ✅ | U, R, V |
| `sec:crossing.braziers` | The Bell-Ringer's Fires | segreto | 2 | Sporgenza a nord-est: bracieri (58, 5), (50, 4), (55, 3); alcova (61–63, 5–7) | Brace | Tacche ai piedi di ciascun braciere (1, 2, 3) | Accenderli in ordine di tacche | Si sbriciola un muro: attrezzi del campanaro (testo), 20 + 10 Schegge | ✅ | U, R, V |
| `sec:crossing.bridge` | The Broken Bridge | segreto | 2 | Moncone a sud della carta stellare (52–53, 34), campata fantasma (52–53, 35–38), belvedere (52–58, 39–42) | Richiamo + Ancora | Tavoletta: «Ciò che ritorna non resta. Ciò che è trattenuto resta.» | Richiamo sul fantasma del ponte, poi Ancora nei 2,6 s in cui torna | Belvedere con panoramica rivedibile; la cinematica *The Watcher Returns* | ✅ | U, **E fixture** (ponte già trattenuto, arrivo a piedi sul belvedere), V |
| `sec:crossing.letter` | The Unburnt Letter | segreto | 3 | Posto di guardia sull'isola del Cavaliere: bacheca (23.4, 8.2), cenere (24.7, 9.1) | Brace e Richiamo | La bacheca bruciata («biglietti per le famiglie»); la cenere reagisce al fuoco e spiega i tentativi sbagliati | Solo la fusione **Traccia di Fenice** (Brace→Richiamo) disbrucia il biglietto; Brace semplice, un'altra fusione di Brace o l'ordine inverso danno tre suggerimenti diversi | Il biglietto di Teo, 20 Schegge, commenti di Lyra e Orren, la lettera accanto al cristallo di Lyra | ✅ | U (anche con un **lancio reale** del giocatore), R, **E input reali** (Traccia di Fenice mirata col mouse, lettura del biglietto), V |
| `sec:crossing.chorus` | The Chorus Crystal | segreto | 2 | Isola del Custode: cristallo (57.2, 16.6), tavoletta (53.3, 16.3) | Specchio equipaggiato | Il cristallo canta la voce dell'Eco equipaggiato e ne prende il colore (equivalente visivo); la tavoletta: «una sola voce sapeva cantare un duetto da sola» | Ascoltarlo con lo Specchio in uno dei due slot: canta due volte | Scena *The Eight Voices* (rivedibile), 15 Schegge, commenti di Lyra e Orren | ✅ | U, R, **E input reali** (E sul cristallo con lo Specchio, scena guardata fino alla fine), V (sequenza di fotogrammi) |
| `egg:reflection` | The Impossible Reflection | easter egg | 2 | Giardino nascosto oltre la porta di radici (4, 29) | Spina (per aprire il giardino) | Uno specchio in un giardino segreto | Guardare nello specchio | Scena: il riflesso con la sciarpa sbiadita e una luce al petto alza la mano prima di Ilo (passo della catena dell'Osservatore) | ✅ | U, V |

## Hollow Refuge

| ID | Nome | Cat. | Liv. | Posizione | Condizione | Indizio | Soluzione | Ricompensa | Impl. | Test |
|---|---|---|---|---|---|---|---|---|---|---|
| `sec:refuge.islet` | The Islet | segreto | 2 | Isolotto (42, 32) nello stagno; striscia d'acqua sottile (42, 30–31) | Balzo | Solo quella striscia d'acqua luccica di viola | Balzo dalla riva nord | Lost Relic *Little Knight Figurine* | ✅ | U, R (solo con Balzo), V |
| `sec:refuge.drawer` | Orren's Locked Drawer | segreto | 3 | Scrivania a ovest della Forgia (5.6, 12) | Aver ascoltato la confessione di Orren (tre chiavi) | Cassetto chiuso col marchio di Orren | Aprirlo dopo la confessione | Cinematica *Orren's Regret*, Lost Relic *Unfinished Blueprint* | ✅ | U (anche: aperto ma memoria mai partita → si ripete), **E input reali**, V |
| `sec:refuge.house` | The Empty House | segreto | 3 | Casa senza tetto nell'angolo nord-ovest (3–9, 3–7) | 8 Echo Memories | Ogni memoria recuperata aggiunge un oggetto sugli scaffali; il testo della casa conta gli oggetti | Recuperare le 8 memorie della casa | A metà (5): Lost Relic *Unsent Letter*. Piena: cristallo *The Ninth Line* (**indizio 3 del Nono Eco**) | ✅ | U, V (vuota e piena) |
| `sec:refuge.bells` | The Twin Bells | segreto | 2 | Due campane a sud del Cuore (22, 27.3) e (28, 27.3), targa (23.6, 28.4) | Specchio | La targa: «suonate insieme richiamano tutti a casa… bisogna essere in due»; una campana da sola non basta | Colpirle entro 0,45 s: col doppio dello Specchio mentre colpisci l'altra, oppure con un Passo Gemello. Impulso non conta | Scena *Everyone Home* (rivedibile), 15 Schegge, nastri persistenti, commento di Orren | ✅ | U (anche con **Passo Gemello e Specchio reali**), R, **E input reali** (Passo Gemello mirato col mouse, scena guardata fino alla fine), V (sequenza di fotogrammi) |
| `sec:refuge.well` | The Well That Answers | segreto | 2 | Pozzo vicino alla piazza (19, 25) | Impulso | Sul bordo: «Bussa, e risponde» | Un Impulso nel pozzo risveglia il dispositivo sul fondo | 15 Schegge, il pozzo resta illuminato, commento di Orren (collega il pozzo alla porta sigillata) | ✅ | U, R, **E input reali** (Impulso mirato col mouse), V |
| `egg:council` | The Wrong Memory | easter egg | 1 | Cristallo accanto all'Archivio (33, 10) | — | «Una riunione importantissima» | Guardarla | Un consiglio solenne... con Pip, che non era ancora nato | ✅ | U, V |
| `egg:melody` | The Secret Melody | easter egg | 3 | Cristalli: La (25, 10) e Re (46, 36) nella Grove, Mi (28, 46) e Fa (54, 31) nella Crossing; organo muto (13–16, 21.4) e spartito (12, 20) nel Rifugio | — | Ogni cristallo canta una nota e mostra tacche e colore; lo spartito di pietra mostra 1-2-3-4-3-2 | Suonare il motivo dell'Eco (La Re Mi Fa Mi Re) sull'organo | Il Cuore canta, i paesani si voltano, un anello di luce resta attorno al Cuore; 25 Schegge | ✅ | U, V |
| `myst:ninth` | The Ninth Echo | mistero | 3 (il più difficile) | Sigillo dei Nove (48, 5–6), passaggio, Camera Dimenticata (52–57, 2–9) nascosta sotto la foresta | I 3 indizi | 6 incavi accesi su 9 più uno per indizio; il motivo dell'Eco si sente sempre più nitido avvicinandosi alla porta, con luci viola visibili | Raccogliere i tre indizi; il sigillo si apre; toccare il Risonatore antico | Cinematica *The Ninth Echo*, Lost Relic unica *The Ninth Chord*, sciarpa *Ninth*, voce speciale nell'Archivio | ✅ | U, **E fixture** (indizi), apertura, ingresso a piedi, visione, ricompense, nessuna ripetizione al ricaricamento, V |

## Anomalie che si attenuano dopo i boss (seconda ondata)

- **Grove** (Sentinella Radicata): spariscono le scintille viola in quattro punti e le Pietre Quiete si posano.
- **Crossing** (Cavaliere): spariscono le scintille viola, la nebbia viola si dirada e i frammenti fluttuano più piano, la luce della porta murata diventa calda.
- Lo stato dipende solo da `save.bosses`: è identico dopo un caricamento. Passa dal vivo quando cade il boss, e il messaggio aspetta la fine delle scene del boss.

## Catene di misteri (attraverso le aree)

| ID | Nome | Passi | Completamento | Impl. | Test |
|---|---|---|---|---|---|
| `chain:ninth` | The Ninth Echo | simbolo incompleto (Grove) → spartito raschiato (Crossing) → memoria della cantante (Rifugio) | Apre il Sigillo dei Nove; 20 Schegge | ✅ | U, E |
| `chain:watcher` | The One Who Watches | memoria dell'esploratrice (Grove) → *The Watcher Returns* (Crossing) → *The Impossible Reflection* (Crossing) | Voce nell'Archivio; 20 Schegge | ✅ | U |
| `chain:lit` | Keep It Lit | lanterna di Bram (Grove) → fischietto della Capitana (Crossing) → lettera mai spedita (Rifugio) | L'alberello del Rifugio regge una lanterna accesa; 30 Schegge | ✅ | U |

## Robustezza
Tutte queste garanzie sono coperte dai test logici.
- **Ricompense**: ogni ricompensa è pagata una sola volta (`claim`, `takeRelic`, `findSecret` idempotenti).
- **Memorie interrotte**: una memoria viene registrata quando parte. Se la pagina si chiude prima della fine, al caricamento successivo il segreto si completa comunque, senza notifiche e senza pagare due volte.
- **Scene mai partite**: una scena rimandata da un combattimento o da un ricaricamento può sempre ripartire (la lanterna, il cassetto, il Risonatore antico).
- **Stato visivo**: i puzzle risolti restano visivamente risolti dopo un ricaricamento (statua aperta, lampade e bracieri accesi, cassetto e forziere aperti).
- **Combattimenti**: nessuna cinematica dei segreti parte durante un combattimento: viene messa in coda e riprodotta alla fine.
- **Ancora**: le catene d'Ancora attraversano gli oggetti che non la accettano, così un colpo diretto a un nemico non va sprecato.

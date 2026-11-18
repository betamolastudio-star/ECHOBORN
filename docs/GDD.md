# ECHOBORN — The Fractured Echoes · GDD essenziale (v0.1)

## Pilastri
1. **Echo Forging è il gioco.** Il giocatore colleziona *comportamenti*, non creature. Ogni Eco cambia ciò che si può fare.
2. **Leggibilità prima di tutto.** Ogni attacco nemico ha un segnale (telegraph) prima del colpo. Nessuna morte arbitraria.
3. **Piccolo ma rifinito.** Meglio una foresta densa di segreti che una mappa vuota.

## Fantasia del giocatore
Ilo, ultimo custode di un *Risonatore* (anello d'ottone con nucleo viola), attraversa un mondo spezzato dalla Frattura.
Il Risonatore registra **gli ultimi 4 secondi** delle azioni di Ilo e può fondere due Echi in un potere nuovo.

## Controlli
| Azione | Desktop | Mobile |
|---|---|---|
| Movimento | WASD / frecce (posizione fisica: su AZERTY diventa ZQSD) | joystick virtuale (metà sinistra) |
| Mira | mouse | auto-mira sul nemico più vicino nella direzione di movimento |
| Attacco (combo 3 colpi) | click sinistro / J | pulsante grande |
| Eco (fusione) | click destro / K | pulsante Eco |
| Schivata | Spazio | pulsante schivata |
| Inverti ordine fusione | Q | pulsante ⇄ |
| Interagisci | E | pulsante contestuale |
| Codex / equipaggiamento | Tab | pulsante libro |
| Pausa | P | pulsante pausa |
Esc non è usato (chiude il fullscreen di CrazyGames). Tutti i tasti sono rimappabili.

## Echo Forging — regole formali
Ogni Eco ha **due ruoli**:
- **Vettore** (slot 1): l'azione principale. Durante l'esecuzione emette *eventi* tipizzati: `start`, `impact`, `hit`, `end`.
- **Infusione** (slot 2): una reazione compatta che si attiva sugli eventi del vettore che accetta, fino a `maxTriggers` volte per lancio.

`Q` scambia gli slot: **A→B ≠ B→A**. Con 8 Echi esistono 56 fusioni ordinate, tutte funzionanti per composizione; quelle curate hanno nome, descrizione e ritocchi di bilanciamento (`src/sim/echo/fusions.ts`).

Risoluzione conflitti (data-driven):
- Infusioni di **movimento** (Blink) scattano al massimo una volta e solo su `end`/`impact`.
- Priorità degli stati sui nemici: **root > slow > knockback** (un nemico ancorato ignora le spinte).
- Mirror non può registrare né riprodurre un lancio di Mirror (niente ricorsione).
- Ogni hitbox colpisce lo stesso bersaglio una volta sola.

Costi: barra di **Risonanza** (100). Si ricarica col tempo e colpendo in mischia → spinge ad alternare spada e poteri.
Costo fusione = costo vettore + 50% costo infusione. Cooldown = cooldown del vettore.

### Registrazione temporale (Mirror)
- Buffer circolare deterministico a 60 tick/s (simulazione a passo fisso, indipendente dal refresh: 60/144/165 Hz danno lo stesso risultato).
- Registrati: posizione, direzione, attacchi (con angolo), schivate, lanci di Echi.
- Il duplicato riproduce la sequenza a velocità 1.5×; i suoi colpi fanno il 70% del danno; i lanci di Echi registrati sono riprodotti in forma ridotta; Mirror registrato viene ignorato.
- Registrazione < 0.5 s → il duplicato esegue un fendente singolo.
- La scia della registrazione è visibile come un nastro di afterimage tenue: il giocatore vede cosa verrà riprodotto.

### Echi (v1)
| Eco | Vettore | Infusione | Uso ambientale |
|---|---|---|---|
| Ember | seme lanciato, esplode dopo 0.45 s | micro-esplosione ritardata | brucia rovi |
| Blink | teletrasporto fino a 64 px, attraversa crepe | ti teletrasporta al punto dell'evento | attraversa varchi |
| Pulse | onda d'urto, respinge nemici e proiettili | mini onda | spinge massi |
| Mirror | duplicato che rigioca gli ultimi 4 s | colpo fantasma sul punto | due piastre insieme |
| Thorn, Anchor, Orbit, Recall | fase 3 | | |

## Nemici (archetipi)
| Nemico | Archetipo | Segnale | Eco |
|---|---|---|---|
| Emberling | artigliere: lancia bombe con marcatore a terra | si gonfia e brilla | Ember |
| Skitterling | inseguitore: gira attorno, poi affonda | occhi rossi + linea | Blink |
| Thudhorn | caricatore: carica in linea retta, stordito contro i muri | zoccolo + freccia a terra | Pulse |
| (fase 3) Thornback, Flicker, Spindle | costruttore di ostacoli, reagisce agli Echi, cecchino | | Thorn, Anchor, Recall |

## Primo minuto (Whispering Grove)
0–10 s: Ilo si sveglia in una radura; una Frattura si apre davanti a lei (evento ambientale, suono, frammento viola).
10–25 s: primo Emberling. Prompt contestuali: attacco, schivata del marcatore.
25–45 s: drop di **Ember**; un muro di rovi a pochi passi insegna l'uso ambientale.
45–75 s: branco di Skitterling; uno lascia **Blink** → rivelazione della prima fusione (Ember→Blink "Flashfire").

## Direzione visiva UI (piano frontend-design)
- **Colori**: Hollow Ink `#1a2a35` (pannelli), Grove Moss `#4f9a6a`, Tide `#63d2c0` (interattivo), Hearth `#f2a65a` (vita), Rift `#a07cff` (Echi/Frattura), Relic Gold `#e8cf7e` (rarità), Mist `#e6f0e8` (testo).
- **Tipografia**: Pixelify Sans (OFL, self-hosted) 400/600, scala 13/16/20/28/40 px, sentence case, nessuna etichetta in maiuscolo.
- **Layout HUD**: in alto a sinistra una fila di "perle" di vita e il filo di Risonanza; in basso a destra **il Risonatore**: due sockets circolari sovrapposti a formare una lente in cui vive il glifo della fusione corrente, con il nome sotto. È l'unico elemento "audace"; tutto il resto è sobrio.
- **Pannelli**: angoli a gradino (clip-path) in Hollow Ink al 94% con filo interno Tide da 2 px, come la cornice del dispositivo.
- **Revisione contro i default**: scartato il "nero + singolo accento acido" → base blu-teal profonda con colori a significato fisso (caldo = vita, viola = Echi, oro = raro). Scartate le card uniformi → un solo pannello per schermata.

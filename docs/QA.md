# QA — Fase 1–2 (vertical slice Whispering Grove)

Data: 2026-11-18. Build: Phaser 3.90.0, Vite 8.3.8, TypeScript 5.9.3.

## Test automatici eseguiti

### Logica (`npm test`, 21/21 passati)
- Mappa: larghezza righe coerente, marker obbligatori presenti; percorribilità (la Hollow e l'alcova segreta **non** sono raggiungibili senza Blink).
- Registratore temporale: finestra esatta, ordine cronologico, azioni fuori finestra scartate, Mirror mai registrato (niente ricorsione), registrazione azzerata al respawn.
- Fusioni: tutte le 12 coppie ordinate si lanciano e si risolvono senza effetti pendenti; `end` scatta una volta sola; Blink come infusione al massimo una volta.
- Blink attraversa le fratture ma non i muri.
- Il doppio di Mirror rigioca un fendente registrato e infligge danno; preme una piastra.
- Determinismo: 900 tick con input identici producono lo stesso stato.
- Fuoco brucia i rovi, la lama no; Pulse sposta il masso; dalla Hollow un solo Pulse porta il masso sulla piastra e apre il cancello.
- Il giocatore muore davvero e resta morto; input premuti durante l'hit-stop non vengono persi.
- Drop garantito dell'Eco anche se gli ultimi nemici muoiono nello stesso tick; Eco non raccolto riproposto al caricamento.
- Lanterne-checkpoint raggiungibili dal sentiero principale.
- Parser dei salvataggi robusto a JSON corrotto.

### End-to-end (`tools/e2e.mjs`, Chrome reale, build di produzione)
Un bot gioca con tastiera e mouse simulati dall'inizio all'uscita della foresta.
Ultimo run: **completato**, 0 errori di console, 0 morti, 1m54s di tempo di gioco.
Tempi misurati dalla telemetria (secondi dal caricamento): primo controllo ~1.8, primo input ~6, primo attacco ~17, primo Eco ~20, prima fusione ~41, Hollow completata ~93, uscita ~132.
Nota: il bot è più veloce ed efficiente di un umano; questi tempi **non** stimano la durata reale di una sessione.

### Layout (`tools/layouts.mjs`)
821×462 (zoom 2), 1920×1080 (zoom 4), mobile 800×450 touch (zoom 2): nessun errore, HUD leggibile, controlli touch separati.

### Revisione del codice (skill code-review, livello high)
10 problemi trovati e corretti, tra cui: impossibilità di morire, input bloccato dopo la chiusura di pausa/Codex, "Erase progress" annullato da un salvataggio in coda, masso richiamabile sopra il giocatore, prompt d'interazione mai visibili.

### Bug trovati dal bot e corretti
- Nemici morti mai rimossi (sagoma bianca residua).
- Nome della fusione invisibile nella carta di rivelazione (animazione CSS).
- **Soft-lock**: Blink non cadeva se gli ultimi nemici morivano nello stesso tick.
- Raggio d'interazione incoerente con l'indicatore visivo.
- Masso che si fermava a una casella dalla piastra.
- Checkpoint fuori dal sentiero (morte → ritorno all'inizio mappa).

## Non ancora testato / limiti noti
- **Prestazioni reali**: i test girano con rendering software (SwiftShader, ~30 FPS). Servono misure su GPU reale, smartphone e Chromebook 4 GB.
- Safari/iOS e Edge non provati (solo Chrome headless).
- SDK CrazyGames in ambiente `crazygames` reale (testato solo il fallback locale/senza SDK).
- Audio: generato e collegato, ma non ascoltato da un umano; bilanciamento dei volumi da verificare.
- Durata sessione: il contenuto attuale (una foresta) è stimato in 6–12 minuti per un nuovo giocatore umano, **sotto** l'obiettivo di 15 minuti medi. Servono spedizioni, Rifugio e boss (fasi 3–4).

## Checklist per tester umani (10–15 min, registrare lo schermo se possibile)
1. Entro 10 secondi sai dove andare? Hai notato la luce-guida?
2. Il primo nemico ti ha insegnato attacco e schivata senza leggere troppo?
3. Hai capito che l'ordine dei due Echi cambia il potere? Hai provato `Q` di tua iniziativa?
4. Quale fusione ti è sembrata più divertente? Quale inutile?
5. I segnali rossi prima degli attacchi erano leggibili? Sei mai stato colpito "senza motivo"?
6. Il Thudhorn: hai scoperto da solo che sbatte contro le rocce?
7. Le piastre gemelle: hai capito il nastro viola del Mirror? Quanto tempo ci hai messo?
8. Qualche momento di noia o di confusione? A che minuto?
9. Al termine, avresti voluto continuare? Cosa ti avrebbe spinto a giocare un'altra spedizione?
10. Su mobile: pulsanti comodi? Dita sopra elementi importanti?

## Raccolta dati sessioni (locale, nessun dato personale)
Nella console del browser: `copy(echobornTelemetry.export())` copia tutte le sessioni salvate nel browser (pietre miliari, morti, fusioni provate, tempo nei menu, campioni FPS, ultimo obiettivo = punto di abbandono).

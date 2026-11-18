# ECHOBORN — The Fractured Echoes

Action RPG 2.5D in pixel art per browser (desktop + mobile), pensato per CrazyGames.
Il cuore del gioco è **Echo Forging**: si raccolgono *comportamenti* di creature (Echi), se ne equipaggiano due nel Risonatore e il loro **ordine** crea una fusione diversa; Mirror rigioca gli ultimi 4 secondi delle tue azioni.

## Avvio

```bash
npm install
npm run dev        # http://127.0.0.1:5173
npm run build      # typecheck + build di produzione in dist/
npm run preview    # serve dist/ su http://127.0.0.1:4173
npm test           # test logici (node:test, nessuna dipendenza)
```

Parametri URL utili (solo QA):
- `?debug=1` overlay FPS/posizione ed espone `window.__echoborn`
- `?debug=1&echoes=ember,blink&at=40,22` concede Echi e teletrasporta (coordinate in tile)
- `?nosdk=1` non carica l'SDK CrazyGames (avvio più rapido offline)

Test end-to-end (richiede Chrome installato e un server attivo):
```bash
node tools/e2e.mjs http://127.0.0.1:4173/ test-results      # playthrough completo con bot
node tools/layouts.mjs http://127.0.0.1:4173/ test-results  # screenshot 821x462, 1920x1080, mobile 800x450
```

## Architettura

| Cartella | Contenuto |
|---|---|
| `src/sim/` | Simulazione pura e deterministica (passo fisso 60 tick/s), nessuna dipendenza da Phaser: mondo, giocatore, nemici (IA a stati), oggetti, collisioni |
| `src/sim/echo/` | Echo Forging: dati Echi e fusioni, motore vettore→infusione, registratore temporale, effetti |
| `src/world/` | Whispering Grove: mappa generata da regole con posizionamenti manuali, incontri a ondate, obiettivi |
| `src/art/` | Tutta la pixel art, generata a runtime (nessun file immagine) |
| `src/render/` | Ponte simulazione → Phaser: sprite interpolati, profondità 2.5D, telegraph, particelle |
| `src/audio/` | Effetti e musica sintetizzati in WebAudio (nessun file audio) |
| `src/input/` | Tastiera per posizione fisica (AZERTY automatico), mouse, touch, rimappatura |
| `src/ui/` | Interfaccia DOM: HUD, Risonatore, carte, Codex, impostazioni, controlli touch |
| `src/platform/` | Adapter CrazyGames SDK v3, persistenza astratta, telemetria locale di sviluppo |
| `src/config/balance.ts` | Tutti i valori di bilanciamento |

Documenti: [docs/GDD.md](docs/GDD.md), [docs/QA.md](docs/QA.md), [docs/CRAZYGAMES.md](docs/CRAZYGAMES.md).

## Licenze
Codice, grafica, musica ed effetti sonori sono originali di questo progetto. Font: Pixelify Sans (SIL OFL 1.1), licenza in `public/licenses/`.

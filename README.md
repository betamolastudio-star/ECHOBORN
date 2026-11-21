# ECHOBORN — The Fractured Echoes

Action RPG 2.5D in pixel art per browser (desktop + mobile), pensato per CrazyGames.
Il cuore del gioco è **Echo Forging**: si raccolgono *comportamenti* di creature (Echi), se ne equipaggiano due nel Risonatore e il loro **ordine** crea una fusione diversa. 8 Echi danno **56 fusioni ordinate**. Mirror rigioca gli ultimi 4 secondi delle tue azioni; Recall fa ripercorrere a un disco la propria traiettoria e riporta indietro ciò che è caduto.

Contenuto attuale (Fase 3):
- **Whispering Grove**, con il mini-boss opzionale Rootbound Sentinel.
- **Shattered Crossing**, con il mini-boss Fractured Knight.
- 6 archetipi di nemici, 2 mini-boss, 4 potenziamenti permanenti, 3 enigmi basati sui nuovi Echi.

## Avvio

```bash
npm install
npm run dev        # http://127.0.0.1:5173
npm run build      # typecheck + build di produzione in dist/
npm run preview    # serve dist/ su http://127.0.0.1:4173
npm test           # 67 test logici (node:test, nessuna dipendenza)
```

Parametri URL utili (solo QA, attivi con `?debug=1`):
- `?debug=1` mostra un overlay con FPS, posizione e area, ed espone `window.__echoborn`.
- `&area=crossing` avvia direttamente in un'area.
- `&echoes=ember,thorn,recall` concede degli Echi.
- `&at=40,22` teletrasporta alle coordinate indicate, in tile.
- `?nosdk=1` non carica l'SDK CrazyGames (avvio più rapido offline).

Strumenti di verifica (richiedono Chrome installato e un server attivo):
```bash
node tools/e2e-full.mjs http://127.0.0.1:4173/ test-results/full   # Grove + Crossing + boss + ricaricamento
node tools/e2e.mjs http://127.0.0.1:4173/ test-results             # solo la Grove (Fase 2)
node tools/probe.mjs http://127.0.0.1:4173/ test-results rootbound # sonda su un singolo incontro
node tools/layouts.mjs http://127.0.0.1:4173/ test-results         # screenshot alle misure CrazyGames
node tools/codexshot.mjs http://127.0.0.1:4173/ test-results       # Codex su iframe piccoli e touch
node tools/fusion-table.ts                                          # rigenera la tabella delle 56 fusioni
```

## Architettura

| Cartella | Contenuto |
|---|---|
| `src/sim/` | Simulazione pura e deterministica (passo fisso 60 tick/s), senza Phaser: mondo, giocatore, nemici (`enemies.ts`, `enemies2.ts`), boss (`bosses.ts`), pericoli con preavviso (`hazards.ts`), oggetti (`props.ts`, `props2.ts`), potenziamenti |
| `src/sim/echo/` | Echo Forging: dati degli Echi e delle 56 fusioni (`data.ts`), registri di vettori, risposte e override (`caster.ts`), primitive componibili (`prims.ts`), registratore temporale, profilazione di bilanciamento (`profile.ts`) |
| `src/world/` | Aree: modulo condiviso degli incontri (`area.ts`), Grove e Crossing (mappa e logica) |
| `src/art/` | Tutta la pixel art, generata a runtime (nessun file immagine) |
| `src/render/` | Ponte simulazione → Phaser: sprite interpolati, profondità 2.5D, preavvisi, effetti, atmosfera |
| `src/audio/` | Effetti e musica sintetizzati in WebAudio, con strati di esplorazione, combattimento e boss |
| `src/input/` | Tastiera per posizione fisica (AZERTY automatico), mouse, touch, rimappatura |
| `src/ui/` | Interfaccia DOM: HUD, Risonatore, Codex con matrice 8×8, carte, impostazioni, controlli touch |
| `src/platform/` | Adapter CrazyGames SDK v3, persistenza astratta, telemetria locale |
| `src/config/balance.ts` | Tutti i valori di bilanciamento, inclusi i limiti di entità |

Documenti:
- [docs/GDD.md](docs/GDD.md): game design document.
- [docs/ECHO_SYSTEM.md](docs/ECHO_SYSTEM.md): il sistema delle fusioni e la tabella delle 56.
- [docs/QA.md](docs/QA.md): test e checklist per i tester.
- [docs/CRAZYGAMES.md](docs/CRAZYGAMES.md): conformità e materiali per la pubblicazione.
- [docs/PHASE3_REPORT.md](docs/PHASE3_REPORT.md): resoconto della Fase 3.

## Licenze
Codice, grafica, musica ed effetti sonori sono originali di questo progetto. Font: Pixelify Sans (SIL OFL 1.1), licenza in `public/licenses/`.

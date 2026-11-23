# ECHOBORN — Release checklist (CrazyGames Developer Portal)

Legenda:
- ✅ pronto e verificato;
- ⚠️ pronto con una riserva scritta accanto;
- ⛔ mancante o da fare fuori da questo ambiente.

Il caricamento sul portale **non** è stato fatto: lo fa lo sviluppatore, con il suo account.

## Build
- ✅ `release/ECHOBORN-CrazyGames.zip`: contenuto di `dist/`, con `index.html` alla radice, percorsi relativi, nessun sorgente, nessuna mappa, nessun segreto. Esito del controllo automatico: `release/package-check.json` (`node tools/release.mjs`).
- ✅ Build estratta, servita come sito statico e avviata in Chrome senza errori né richieste fallite (screenshot `release/smoke-extracted-build.png`).
- ✅ Dimensioni (Fase 6): download iniziale circa 1,7 MB (zip 499 KB), molto sotto i 20 MB della homepage mobile e i 50 MB del limite; 8 file (incluso il chunk del prologo, 6,7 KB), contro un limite di 1.500.
- ⚠️ Compressione: CrazyGames richiede build compresse (Brotli o Gzip); di solito la applica il portale al caricamento. Verificarlo nell'anteprima del portale.

## SDK e requisiti
- ✅ CrazyGames SDK v3: `init`, gameplayStart/Stop, loadingStart/Stop, happytime con limite di frequenza, `muteAudio` prioritario, Data Module con ripiego locale, locale da `systemInfo`. Test in `tests/platform.test.ts`.
- ✅ Basic Launch: annunci disattivati (`ADS_ENABLED = false`), nessun pulsante rewarded, nessun login, nessun fullscreen personalizzato.
- ⛔ Da attivare sul portale: la voce **"Progress Save"** (Data Module). Senza, il gioco salva in locale, che va comunque bene ma non segue l'utente tra dispositivi.
- ⛔ Da verificare nell'ambiente reale: l'SDK su `crazygames.com`, cioè l'anteprima del portale, mai provata qui.

## Testi
- ✅ Titolo, descrizione breve e descrizione completa in inglese: `release/metadata/STORE_TEXT.md`.
- ✅ Controlli desktop e mobile, presi dal codice.
- ✅ Categoria e tag suggeriti, da scegliere tra quelli che il portale propone.
- ✅ Lingue: inglese e italiano.

## Copertine
- ⚠️ `release/covers/` contiene 1920×1080, 800×1200 e 800×800, composte con la grafica originale del gioco e con il solo titolo come testo. Riserva: le linee guida dicono "don't use blurry or pixelated visuals". Le copertine sono pixel art nitida a scala intera, quindi stile e non sgranatura, ma un revisore potrebbe giudicarle "pixelated". Per massimizzare il CTR conviene commissionare un'illustrazione definitiva sullo stesso concept (brief nel report della Fase 5).

## Video
- ⚠️ `release/videos/`: 16:9 a 1920×1080 e 2:3 a 720×1080, entrambi da gameplay reale, senza audio, aperti dalla copertina statica, al massimo 20 s, sotto i 50 MB. Riserva: il formato è **WebM (VP9)**, perché il solo encoder disponibile qui è VP9. La documentazione non indica il contenitore richiesto: se il portale rifiutasse il WebM, convertire in MP4 (H.264) con HandBrake, come suggerisce CrazyGames. Il verticale è 720×1080: se il portale chiedesse 1080 di larghezza, riesportarlo con `tools/video.mjs`.

## Qualità
- ✅ Test automatici verdi (vedi `docs/QA.md`).
- ✅ Nessun P0 o P1 aperto noto (vedi `docs/PHASE5_REPORT.md`, sezione 12).
- ⛔ Playtest umani: non ancora fatti (procedura in `docs/PLAYTEST_RESULTS.md`).
- ⛔ Prove su hardware reale (smartphone, GPU, Safari/Edge): non fatte in questo ambiente.

## Al momento del caricamento
1. Caricare lo zip, verificare l'anteprima del portale su desktop e su mobile, e controllare la console.
2. Attivare "Progress Save".
3. Incollare i testi da `STORE_TEXT.md`.
4. Caricare le 3 copertine e i 2 video.
5. Selezionare le lingue: inglese e italiano.
6. Inviare per il Basic Launch. **Non** chiedere il Full Launch.

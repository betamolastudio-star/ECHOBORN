# ECHOBORN — Phase 4 design ("The Living Fracture")

Working design document. Decisions taken autonomously (the brief asks not to stop for
minor technical confirmations); each is justified here and summarised in PHASE4_REPORT.md.

## 0. Principles
- Keep the architecture: Phaser-free deterministic sim (`src/sim`), `Area` objects built per
  scene (`src/world`), DOM UI (`src/ui`), runtime-generated art and audio. No new runtime deps.
- Everything new is data-driven and testable with `node --test`.
- Fewer, better systems. No fake buttons: every UI entry does something real.

## 1. Flow
```
New game → Whispering Grove → Shattered Crossing → (Knight beaten) Spire door opens
        → The Hollow Refuge (hub) ⇄ Expeditions (seeded runs, 6–9 min)
        → 3 Memory Keys (first clear of each mode) → Archivist's Stacks → ending
        → Challenge Mode + Daily Fracture + mastery challenges
```
New players still start in the Grove: the Refuge never blocks the first minute.

## 2. Areas
`AreaId = 'grove' | 'crossing' | 'refuge' | 'expedition' | 'stacks'`.
- **refuge**: hand-made map. Heart Crystal (spend Memory Shards), Forge (Codex + training
  ground with dummies), Expedition Table, Memory Archive, Archivist gate, NPCs.
- **expedition**: built at scene start from `ExpeditionPlan` (seed + mode + challenge flags).
- **stacks**: the Archivist arena (ruined library over the Fracture), checkpoint at the door.

## 3. Expeditions (`src/world/expedition/`)
- Rooms are hand-made templates (20×14 tiles) with markers; a seeded RNG (mulberry32)
  picks templates and contents. Layout is a vertical chain going north:
  `entry → zone1 → fork(2 rooms side by side: safe | risky) → special → reward → zone2 → finale → exit`.
- Every template is validated by a test: all doors reachable by walking from the entry
  with only the Echoes the mode guarantees (BFS on walk flags, gates treated as open).
- Seeds: `hash(mode, n)`; Daily Fracture uses `YYYYMMDD`. Same seed → same plan (tested).
- Modes:
  - **Fracture Hunt**: combat rooms with escalating waves, risky fork = elite + better reward,
    finale = elite "Fracture Heart" guardian.
  - **Lost Memories**: exploration rooms with memory fragments (collectibles), residue
    puzzles, hidden alcoves, fewer fights; finale = residue vault puzzle + guardian.
  - **Echo Surge**: the run gives a temporary Echo pair (from all 8); at each surge altar the
    player swaps one slot for an offered Echo; rewards scale with distinct fusions cast.
- Run modifiers (choice of 2 at the reward room; 1 pre-run slot once unlocked). Each changes
  play, small set, capped stacking. See `src/sim/runmods.ts`.
- Results screen → Memory Shards (+first-clear bonuses, idempotent by run id) → Refuge.
- Leaving mid-run (reload, quit): the run is abandoned, no partial rewards, back to the
  Refuge with a notice. Permanent progress is never lost.

## 4. Echo Residue (`src/sim/residue.ts`)
Some casts leave a visible trace for a few seconds. Max 4 active (oldest fades), 5 s life.
| Residue | Left by (carrier) | On its own |
|---|---|---|
| Rift | Blink (departure point) | stepping in warps you to the arrival point (enemies too) |
| Cinder | Ember (impact) | burns enemies standing in it |
| Node | Mirror (where the double ends) | the next cast made inside it is empowered ×1.3 |
Interactions: Pulse wave → destabilise (burst, damage, removes it); Anchor bolt → fix
(life 12 s, presses residue sockets); Recall disc → carried back to the player; Mirror
double crossing it → re-triggers it. Echo Wardens absorb residues they touch (shield).
Residues are sim effects (deterministic), cleared on scene change, never saved.

## 5. Permanent progression (`src/game/meta.ts`)
Memory Shards from expeditions (by mode/difficulty), bosses (first kill), challenges.
Unlocks (Heart Crystal), each once, saved by id:
1. `training+` Training ground expansion (moving dummy, shield dummy, summon Skitterlings).
2. `surge` New expedition: Echo Surge (Hunt + Lost Memories are free).
3. `premod` Choose a starting run modifier.
4. `archive+` Archive expansion (run history, per-fusion use counts, best times).
5. `resonator1`, `resonator2` Resonator: +10 max resonance each (moderate).
6. Cosmetics: scarf palettes (Ember Red, Fracture Violet, Archivist Gold) — visual only.
No grinding: one average run (~35 shards) buys a small unlock; everything ≈ 10–12 runs.

## 6. The Archivist (`src/sim/archivist.ts`)
HP 170; phases at 66% / 33%. Records the player with its own Recorder (5 s window, visible
"REC" mark), then replays a hostile copy: recorded slashes/casts become telegraphed hazards
(0.45 s warning) along the recorded path. Movement replays at 1× speed.
- **Mastery ("Echo Backlash")**: while recording, the boss marks the sigil where it will
  stand during the replay. Hostile actions replayed inside that sigil hit the Archivist
  itself: stagger 3 s, +damage taken ×2. Dodging a whole replay without being hit also opens
  a short vulnerable window. So the player can deliberately "perform" for the recording.
- P1 Observation: shard volleys, slow sweeps, recordings announced clearly.
- P2 Reflection: replays combined with own attacks; unstable time zones (slow fields that
  also slow projectiles) appear; the library tilts (visual).
- P3 Fractured Memory: summons a looping Temporal Copy (HP 8, replays a longer recording);
  the boss channels "Erasure" (10 s). Destroying the copy breaks the channel and stuns the
  boss. If Erasure completes it hits the arena except three glowing alcoves (avoidable).
- Defeat → ending sequence → +100 shards, story flag, Challenge Mode. Re-fight from the Refuge.

## 7. Challenges
Mastery challenges (8, each once, shards): no-damage run, elite with 2 different fusions,
Surge run casting 6 distinct fusions, find a secret alcove, Archivist via Backlash, clear a
Challenge run, 20 fusions discovered, Daily Fracture clear. Daily Fracture: date seed, one
attempt counted per day for its reward, no streaks, no penalty.

## 8. Localisation (`src/i18n/`)
gettext-style catalogue: `L('English source', params)` returns Italian when the locale is
`it`, else English (fallback). One catalogue file per language; a test scans the sources for
`L('…')` and fails if the Italian catalogue misses any. Locale: save setting → CrazyGames
`user.systemInfo.locale` → navigator.language → 'en'. Selectable in Settings.

## 9. Save v3
New fields: `shards`, `unlocks[]`, `keys[]` (modes cleared), `runs` (counts, best times,
history ≤ 20), `rewardsClaimed[]` (idempotency ids), `challenges[]`, `cosmetic`, `story`
(`archivist`, `ending`), `daily` (last date cleared), `locale`, `stats.expeditions`,
`fusionUse` (counts). v2 → v3 migration fills defaults. `area` may be 'refuge'/'stacks';
'expedition' is never restored (the run is abandoned → refuge).

## 10. Audio
Data-driven track table: grove, crossing, refuge (warm, slow), expedition (driving),
archivist (dark, odd meter feel), plus combat/elite layer and victory jingle; new sfx:
shard, residue, rec, backlash, unlock.

## 11. Analytics (local only)
DevTelemetry: session length, active vs menu time, expeditions started/completed/abandoned
with duration, fusion use, deaths, retries, bosses, last objective at unload (drop-off).
No personal data. Exported via `__echoborn.telemetry` in debug and `?debug=1` overlay.

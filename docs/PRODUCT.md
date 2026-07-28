# Tower Defence Vertical Slice — Product Specification

## 1. Product goal

Build a small, complete, deterministic tower-defence game for desktop web browsers. The slice exists to evaluate multi-agent software-development workflows, so clear rules, inspectable state, and objective tests matter more than breadth or visual polish.

The intended first-time human game lasts approximately 5–8 minutes, excluding time spent paused. This is a manual gameplay target rather than an automated pass/fail gate because Preparation has no time limit. A player should learn that:

- Bolt Towers provide inexpensive, rapid single-target damage.
- Cannon Towers provide slower Splash Damage and counter Armored Enemies.
- A mixed build with deliberate upgrades wins.
- Doing nothing loses no later than wave 2.

All player-facing text is English.

## 2. Player flow and states

### 2.1 Game Status

The Game Status is:

- `preparation`: the phase before wave 1;
- `defense`: the current wave has pending or active enemies;
- `intermission`: waves 1–4 are resolved and the next wave is pending;
- `victory`: wave 5 is resolved and base health is positive;
- `defeat`: base health is zero.

Pause is tracked separately from Game Status. It suspends an underlying `defense` or `intermission` phase.

### 2.2 Status transitions

1. Load or Restart Game creates `preparation` with the canonical initial snapshot.
2. In `preparation`, the player may build without a time limit.
3. `Start Wave` starts wave 1 and enters `defense`.
4. Resolving every spawn and enemy in waves 1–4 enters `intermission`.
5. Intermission lasts 240 simulation ticks (12 seconds).
6. `Start Next Wave` reduces the intermission countdown to zero; the next tick starts the wave.
7. Intermission expiry starts the next wave automatically and enters `defense`.
8. Resolving wave 5 with positive base health enters `victory`.
9. Base health reaching zero during leak resolution enters `defeat`. Defeat takes precedence over a Resolved Wave or Victory on the same tick.
10. Pause is available in `defense` and `intermission`.
11. While paused, only `Resume` and `Restart` are active.
12. Restart Game from any phase or outcome abandons the current game and creates a canonical `preparation` game without confirmation.

Terminal outcomes are immutable except for Restart Game.

## 3. Player actions and HUD

The player selects one of eight fixed build pads on the map:

- On an empty pad, the UI offers both tower types.
- On an occupied pad, the UI shows tower type, level, current stats, and an upgrade action.
- Actions that are not Affordable remain visible but disabled with a reason.
- Level 3 towers show `Max level`.

Every Build Pad can be selected with either pointer input or keyboard input. The complete core loop—selecting a Build Pad, building and upgrading Towers, starting Waves, skipping Intermissions, pausing, resuming, and restarting—must be operable without pointer input.

Building and upgrading towers are allowed in `preparation`, `defense`, and `intermission`. They are disabled during Pause and after Victory or Defeat. Rule-affecting actions become ordered simulation commands and are validated atomically when processed. A rejected action makes no partial state change.

Build Tower and Upgrade Tower are Affordable when current Currency is at least their Build Cost or Upgrade Cost. Processing either action applies the complete action and deducts the exact applicable Build Cost or Upgrade Cost, or rejects it and leaves Currency and game entities unchanged.

The persistent DOM HUD shows:

- currency;
- base health;
- `Wave N / 5`;
- queued plus active enemy count;
- current Game Status;
- selected tower/pad details;
- pause/resume;
- restart;
- start-wave or start-next-wave action when applicable.

There is no selling, refund, relocation, undo, targeting-mode selection, or free-form placement.

## 4. Map

The logical playfield is 960 × 540 pixels. The visible path corridor is 44 pixels wide; only its centerline affects simulation.

The minimum supported desktop viewport is 1280 × 720 CSS pixels. The application may scale the logical playfield to fit this viewport without changing simulation geometry. Smaller viewports are outside the vertical slice's compatibility guarantee.

### 4.1 Path

| Point      |   X |   Y |
| ---------- | --: | --: |
| P0 — spawn | -30 | 300 |
| P1         | 140 | 300 |
| P2         | 140 | 120 |
| P3         | 400 | 120 |
| P4         | 400 | 430 |
| P5         | 680 | 430 |
| P6         | 680 | 220 |
| P7 — base  | 930 | 220 |

The axis-aligned path is exactly 1,660 pixels long.

### 4.2 Build pads

| ID  |   X |   Y |
| --- | --: | --: |
| B1  |  80 | 210 |
| B2  | 250 | 210 |
| B3  | 330 | 280 |
| B4  | 490 | 350 |
| B5  | 550 | 500 |
| B6  | 610 | 310 |
| B7  | 760 | 330 |
| B8  | 820 | 150 |

One pad holds at most one tower. Pads cannot be blocked, moved, or added at runtime.

## 5. Deterministic simulation rules

### 5.1 Time and numbers

- Simulation rate: 20 integer ticks per second.
- Rendering may run at any frame rate and may interpolate visually.
- Movement uses integer Path Progress units, with 20 units per pixel. An Enemy with speed `S` pixels/second advances exactly `S` Path Progress units per tick.
- Health, damage, Currency, Rewards, cooldowns, Range values, spawn times, Path Progress, IDs, and command sequences are integers.
- The game has no random-number generator.

### 5.2 Tick order

Every unpaused tick uses this total order:

1. Apply commands scheduled for the tick in ascending command-sequence order.
2. Spawn wave entries scheduled for the current wave tick in content order.
3. Process towers in ascending build-pad ID.
4. For each eligible Tower, select a Target and resolve its attack immediately.
5. Resolve deaths and rewards immediately after each tower attack.
6. Move Active Enemies in ascending spawn ID.
7. Resolve leaks in ascending spawn ID.
8. Evaluate Defeat, Resolved Wave, Intermission, and Victory in that order.
9. Advance applicable global, wave, cooldown, and intermission counters.

This order deliberately lets a tower attack an enemy that was still on the path at the start of the tick, but not an enemy that has already leaked. A newly spawned enemy may be targeted during its spawn tick.

### 5.3 Movement and leaks

- Each Enemy stores scalar Path Progress; its position is derived from the Path polyline.
- Enemies do not collide, block, attack, regenerate, or affect each other's speed.
- An enemy reaching or exceeding path length during movement leaks in that tick and is removed.
- A Leak deals that Enemy type's Leak Damage and awards no Currency.

### 5.4 Targeting

For each attack:

1. Consider Active Enemies whose centers are within the Tower's inclusive Range.
2. Choose the Frontmost Enemy.
3. If Path Progress is equal, choose the Enemy with the earlier Spawn, represented by the lower spawn ID.

Range and Splash Radius checks use squared integer distances and inclusive boundaries.

### 5.5 Attack timing and damage

- A tower stores `nextAttackTick`.
- A new tower is immediately eligible.
- If `currentTick >= nextAttackTick` and a target exists, the tower attacks and sets `nextAttackTick = currentTick + intervalTicks`.
- If no target exists, it remains eligible.
- Upgrading never resets or shortens an already scheduled cooldown. New interval values apply after the next attack.
- Bolt Tower attacks deal instantaneous, single-target Light Damage.
- Cannon Tower attacks deal instantaneous Heavy Damage centered on the selected Target.
- Every Active Enemy within the inclusive Splash Radius takes full damage; there is no falloff.
- Cannon victims are snapshotted, then damaged in ascending spawn-ID order.
- Later towers retarget after deaths caused by earlier towers.
- Overkill has no additional effect, and an enemy can reward only once.

Render-only tracers or flashes may illustrate an attack but cannot affect simulation.

## 6. Towers

Each tower has one linear upgrade path and a maximum of three levels. A level row contains the complete resulting statistics.

An Upgrade Cost on a level row is the cost paid to reach that Tower Level from the previous level. Level 1 has no Upgrade Cost because Build Tower creates it directly at level 1.

### 6.1 Bolt Tower

Role label: `Fast single-target damage`

Build Cost: 80

| Level | Upgrade Cost |   Damage |   Attack Interval |  Range |
| ----- | -----------: | -------: | ----------------: | -----: |
| 1     |            — | 12 light | 10 ticks / 0.50 s | 150 px |
| 2     |           70 | 18 light |  9 ticks / 0.45 s | 160 px |
| 3     |          110 | 28 light |  8 ticks / 0.40 s | 175 px |

### 6.2 Cannon Tower

Role label: `Slower area damage; ignores armor`

Build Cost: 140

| Level | Upgrade Cost |   Damage |   Attack Interval |  Range | Splash Radius |
| ----- | -----------: | -------: | ----------------: | -----: | ------------: |
| 1     |            — | 34 heavy | 30 ticks / 1.50 s | 135 px |         48 px |
| 2     |          100 | 50 heavy | 27 ticks / 1.35 s | 145 px |         55 px |
| 3     |          150 | 74 heavy | 24 ticks / 1.20 s | 160 px |         64 px |

## 7. Enemies

| Type          | Health |   Speed | Reward | Leak Damage | Rule                         |
| ------------- | -----: | ------: | -----: | ----------: | ---------------------------- |
| Grunt         |    100 | 48 px/s |     10 |           1 | Baseline                     |
| Runner        |     60 | 78 px/s |      8 |           1 | Fast, low health             |
| Armored Enemy |    300 | 30 px/s |     25 |           3 | Armor 6 against Light Damage |

Armored Enemy damage resolution:

- Light Damage: `max(1, rawDamage - 6)`;
- Heavy Damage: full raw damage.

There are no other resistances, shields, status effects, enemy attacks, or special movement rules.

## 8. Economy

- Starting currency: 240.
- Starting base health: 20.
- Currency is integer-only and cannot become negative.
- Destroy Enemy grants that Enemy's Reward exactly once and immediately.
- Leak never grants a Reward.
- There is no passive income, interest, wave bonus, perfect-wave bonus, refund, selling, respec, or healing.

| Wave  | Maximum reward |
| ----- | -------------: |
| 1     |            100 |
| 2     |            136 |
| 3     |            245 |
| 4     |            308 |
| 5     |            414 |
| Total |          1,203 |

Maximum available currency in one game is 1,443 including starting currency.

## 9. Five waves

All spawn ticks are relative to the start of their wave. Formula notation below is a specification convenience; implementation must expand entries into immutable, sorted content. Equal-tick entries retain declaration order before spawn IDs are allocated.

### Wave 1 — Basic introduction

- 10 Grunts.
- Grunt `k = 0…9` at tick `28 × k`.
- Last spawn: tick 252 / 12.6 seconds.
- Total health: 1,000.

### Wave 2 — Speed pressure

- 12 Runners at tick `15 × k`, `k = 0…11`.
- 4 Grunts at tick `40 + 50 × k`, `k = 0…3`.
- Runner entries are declared first, so a Runner precedes a Grunt on shared tick 90.
- Last spawn: tick 190 / 9.5 seconds.
- Total health: 1,120.

### Wave 3 — Armor introduction

- 12 Grunts at tick `10 + 25 × k`, `k = 0…11`.
- 5 Armored Enemies at tick `100 × k`, `k = 0…4`.
- Last spawn: tick 400 / 20 seconds.
- Total health: 2,700.

### Wave 4 — Mixed packs

For pack `j = 0…3`, base tick is `100 × j`:

- Runners at base offsets 0, 7, 14, and 21.
- Grunts at base offsets 30 and 44.
- Armored Enemy at base offset 80.

Totals: 16 Runners, 8 Grunts, 4 Armored Enemies; last spawn at tick 380 / 19 seconds; total health 2,960.

### Wave 5 — Final combined pressure

For group `j = 0…5`, base tick is `80 × j`:

- Armored Enemy at base offset 0.
- Runners at base offsets 6, 18, and 30.
- Grunts at base offsets 12 and 36.

Totals: 6 Armored Enemies, 18 Runners, 12 Grunts; last spawn at tick 436 / 21.8 seconds; total health 4,080.

## 10. Canonical evaluation strategies

### 10.1 Reference victory

Only issue these actions during `preparation` or `intermission`:

- Before wave 1: build Bolt L1 on B2; build Cannon L1 on B3. Currency: 20.
- After wave 1: upgrade B3 Cannon to L2.
- After wave 2: build Bolt L1 on B4; upgrade B2 Bolt to L2.
- After wave 3: build Cannon L1 on B6; upgrade B4 Bolt to L2.
- After wave 4: upgrade B6 Cannon to L2; build Bolt L1 on B7; upgrade B3 Cannon to L3.

For each Intermission, issue the listed actions at the first command boundary after entering Intermission, in the listed order. Do not issue `Start Next Wave`; after the actions, wait the full 240 unpaused Intermission ticks and let the next Wave start automatically.

Acceptance:

- The strategy wins deterministically.
- It finishes with at least 8 base health.
- It uses both tower types and upgrades.
- It requires no tower builds during Defense.
- It waits the full 240 unpaused ticks of every Intermission and never uses `Start Next Wave`.
- From the start of wave 1 through the terminal outcome, it consumes no more than 8,400 unpaused simulation ticks, including Intermissions and excluding Preparation.
- Its exact terminal tick, remaining health, and remaining currency become reviewed regression values after the first implementation.

The initial numeric balance failed its first production-content simulation audit: after wave 1 the strategy had 15 Base Health and 70 Currency, so the required 100-Currency Cannon upgrade was not Affordable; the Game reached Defeat during wave 3. The first balance-correction pass must keep the Map, Build Pads, Enemy definitions, Wave compositions and timings, economy, and the complete Reference Victory command tape unchanged. It may change only Tower Damage, Attack Interval, Range, and Splash Radius while preserving the distinct Bolt Tower and Cannon Tower roles. If no compliant tuning satisfies the Reference Victory and No-Defense Defeat criteria, stop for another recorded content decision before changing any other value.

### 10.2 Reference defeat

Start each wave and build nothing. This must end in Defeat no later than wave 2.

## 11. Product success criteria

- One map, two tower types, three enemy types, and exactly five waves are present.
- A first-time evaluator can identify the path, spawn, base, pads, costs, currency, health, wave, start, pause, and restart controls without external instructions.
- Both tower roles and all enemy distinctions are observable through geometry, color, labels, or a compact legend; meaning never relies on color alone.
- At least one Affordable, understandable strategy reaches Victory, and doing nothing reaches Defeat.
- The canonical winning game finishes with at least 8 health within 8,400 unpaused simulation ticks measured from the start of wave 1 through Victory, including Intermissions and excluding Preparation.
- Pause freezes every simulation-derived value.
- Restart Game produces the canonical initial snapshot from Defense, Pause, Victory, and Defeat.
- The complete core loop is keyboard-operable, including Build Pad selection.
- Victory and Defeat use unambiguous, keyboard-reachable overlays with Restart Game.
- Normal play produces no uncaught errors or console errors.
- At a 1280 × 720 CSS-pixel viewport, the release build has no overlapping, clipped, or inaccessible required controls and the complete playfield remains usable.

## 12. Deliberate scope exclusions

In addition to backend services, accounts, multiplayer, procedural maps, map editor, meta-progression, production artwork, audio, and mobile-native apps, exclude:

- multiple maps or difficulty modes;
- free placement, path blocking, or pathfinding;
- selling, refunds, relocation, undo, or respec;
- branching upgrades or configurable targeting;
- randomness, critical hits, evasion, or randomized waves;
- projectile physics, status effects, tower damage, or tower destruction;
- fast-forward or speed controls;
- persistence, save/load, replay UI, or local-storage progression;
- tutorials beyond inline labels;
- localization infrastructure;
- telemetry, scoreboards, online content, or runtime editors;
- general-purpose ECS, physics, or state-management frameworks;
- production particles, animation, artwork, or sound;
- mobile-specific or touch-specific design work.

Simple geometric animation, health bars, selection rings, and attack flashes are allowed only as read-only presentation.

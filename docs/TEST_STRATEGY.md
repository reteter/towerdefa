# Test Strategy

## 1. Quality goals

Tests must prove that the slice is:

- deterministic: identical content and ordered commands produce identical states and events;
- correct: product rules, economy, waves, combat, and lifecycle match the specification;
- integrated: browser intents become valid commands and state becomes accurate Canvas/DOM output;
- complete: every required feature has evidence;
- reliable: tests do not depend on wall-clock sleeps, animation cadence, unordered iteration, network, locale, or system randomness;
- inspectable: failures identify the simulation tick, command history, content version, and state/event difference.

Most coverage belongs in pure unit and headless simulation tests. A smaller browser suite proves wiring and real player flows.

## 2. Test layers

### 2.1 Unit tests

Test pure modules without DOM, Canvas, or real timers:

- content validation and reference integrity;
- Path length, interpolation, Path Progress, and inclusive Range boundaries;
- command ordering, validation, rejection reasons, and atomicity;
- tower builds, upgrades, costs, max level, and insufficient funds;
- Frontmost Enemy selection and earlier-Spawn tie-break;
- Bolt and Cannon damage, armor, splash snapshots, overkill, and unique rewards;
- `nextAttackTick` boundaries and upgrade cooldown semantics;
- movement, exact base arrival, leaks, and health floor;
- wave schedules, equal-tick declaration order, completion, and intermission;
- Defeat precedence, Victory timing, and terminal-outcome immutability;
- canonical initialization, ID allocation, selectors, and serialization;
- fixed-step accumulator, pause, resume, visibility pause, and restart clearing.

Required edge cases include exact Range/Splash Radius boundaries, exact lethal damage, exact-zero Currency, one Currency short, equal Path Progress, Spawn-and-attack on one tick, attack-before-Leak ordering, final-Wave last Enemy, and simultaneous Defeat/Resolved Wave.

### 2.2 Headless deterministic simulation tests

A scenario runner takes:

```text
production or fixture content
+ ordered tick-stamped command tape
+ maximum tick count
```

It returns terminal status, selected checkpoints, an economy/event ledger, and canonical final state.

Required invariants:

- repeated runs are byte-identical after canonical serialization;
- batch advancement equals one-tick-at-a-time advancement;
- render frequency cannot affect results;
- pausing for arbitrary browser frames cannot change simulation state;
- restart equals fresh initialization, including IDs and command sequences;
- collections/events have stable order;
- currency never becomes negative and base health never increases;
- destroyed or leaked Enemies never act, become a Target, Leak, or grant a Reward again;
- each command applies completely or changes nothing;
- each wave spawns exactly its declared composition once;
- no state-changing event occurs after Victory or Defeat;
- victory cannot precede complete resolution of wave 5.

Required scenarios:

1. **No-Defense Defeat:** start waves, build nothing, reach Defeat no later than wave 2.
2. **Reference Victory:** execute the `PRODUCT.md` strategy, issue each Intermission's actions at its first command boundary, never use `Start Next Wave`, wait all 240 unpaused Intermission ticks, use both towers and upgrades, and reach Victory with at least 8 health within 8,400 unpaused simulation ticks measured from the start of wave 1, including Intermissions and excluding Preparation.
3. **Economy ledger:** Destroy Enemy, Build Tower, Upgrade Tower, actions that are not Affordable, invalid commands, and exact balances.
4. **Frontmost Enemy tie:** equal Path Progress resolves to the Enemy with the earlier Spawn, represented by the lower spawn ID.
5. **Upgrade boundary:** compare exact before/after damage, timing, range, and unchanged scheduled cooldown.
6. **Pause equivalence:** equal simulation ticks with and without paused render frames end identically.
7. **Restart equivalence:** Restart Game from Defense, Intermission, Pause, Victory, and Defeat.
8. **Final-wave transition:** wave 5 finishing spawns is not victory while enemies remain.
9. **Terminal precedence:** Defeat on a Resolved Wave tick remains Defeat.

Prefer targeted checkpoint assertions and readable event ledgers. A small canonical hash is a regression tripwire, not the only assertion. The first approved balance-correction pass may change only Tower Damage, Attack Interval, Range, and Splash Radius; it must keep every other content value and the Reference Victory command tape fixed. Reviewed balance changes may update fixtures only with an entry in `docs/DECISIONS.md`.

### 2.3 Integration tests

Use fake clocks and adapters to cover:

- content load → validate → game creation;
- semantic intent → scheduled command → event/state;
- fixed-step accumulator → exact number of steps;
- snapshot → UI view model/HUD;
- pause/resume and visibility pause → runtime/clock behavior;
- restart → new state plus cleared queue, selection, effects, and overlay;
- terminal outcome → correct overlay and disabled commands;
- pad selection → build tower, tower selection → upgrade tower;
- renderer consumes read-only view data without changing simulation;
- resize changes viewport only.

Avoid pixel-buffer assertions for ordinary integration behavior.

### 2.4 Browser tests

Use Playwright Chromium against the built application with a canonical 1280 × 720 CSS-pixel viewport. Use accessible roles and stable test IDs only where semantic locators are insufficient. Fail on uncaught exceptions, unhandled rejections, or console errors.

Required journeys:

1. Initial state and HUD.
2. Build both Tower types on valid Build Pads; reject occupied pads and actions that are not Affordable.
3. Upgrade Tower; show Upgrade Cost/stat changes, not-Affordable state, and maximum Tower Level.
4. Accelerated exact-tick reference victory through all five wave indicators.
5. Accelerated No-Defense Defeat.
6. Pause mid-wave, verify tick and positions freeze, resume, and verify progress.
7. Restart Game from Defense, Pause, Victory, and Defeat.
8. Complete a core-loop keyboard journey including Build Pad selection, Build Tower, Upgrade Tower, Wave controls, Pause, Resume, and Restart Game; verify visible focus, readable Pause/Victory/Defeat overlays, and the Canvas accessible name.
9. Verify complete playfield usability and no overlapping, clipped, or inaccessible required controls at 1280 × 720 CSS pixels, plus a resize-without-state-mutation smoke.

Do not wait through real-time matches. The test build may use `window.__TD_TEST__.advanceTicks(n)`, but it must run the same production rules and content.

### 2.5 Manual gameplay evaluation

On the release build, record:

- whether a new evaluator can identify every resource, action, tower role, enemy role, and lifecycle state;
- observed first-time human duration from initial interaction to the terminal outcome, excluding Pause, with 5–8 minutes treated as a qualitative target rather than an automated gate;
- canonical strategy result, terminal tick, remaining health, and remaining currency;
- no-defense result and terminal tick;
- whether difficulty escalates without long dead time;
- whether errors and disabled actions are understandable;
- whether Pause, Victory, Defeat, and Restart Game are unambiguous;
- keyboard/readability observations.

Manual evaluation supplements automated correctness; it does not override a failing deterministic fixture.

## 3. Content validation

Production content validation must report file/content ID/property path and enforce:

- exactly one map, two tower types, three enemy types, five ordered waves;
- valid unique IDs and references;
- exactly eight valid pads;
- finite positive integer costs, stats, speeds, ranges, Attack Intervals, counts, and spawn intervals;
- nonnegative sorted spawn ticks with stable equal-tick ordering;
- contiguous upgrade levels without cycles;
- valid map geometry and declared path length;
- all Enemy types appear and all Tower types are Affordable in intended play;
- the Reference Victory is Affordable if all preceding expected Enemies are destroyed;
- no zero-speed Enemy, invalid Attack Interval, duplicate Reward, unending Wave, or impossible transition.

## 4. Regression and coverage policy

- Run formatting, lint, typecheck, content validation, unit, simulation, integration, build, and browser tests before completion.
- Pure simulation code targets at least 90% branch coverage. Global percentage is secondary because Canvas/bootstrap code has different value.
- Coverage cannot substitute for required scenarios or boundary tests.
- Golden hash/event changes require reviewer acknowledgment and a product or architecture decision.
- No test may be skipped, loosened, deleted, made timing-tolerant, or replaced by a meaningless assertion merely to make implementation pass.
- Flakes must be fixed at their source. Retries may diagnose infrastructure but cannot hide repeatable failures.

## 5. Flake prevention

- Never use arbitrary sleeps for gameplay.
- Advance exact ticks or fake clocks.
- Keep IDs and command sequences explicit.
- Canonically sort serialized entities and events.
- Use no network, backend, locale-dependent formatting, current date, or randomness in simulation tests.
- Disable only presentation transitions in browser test mode.
- Wait on semantic DOM or diagnostic state, not pixel color or animation duration.
- Use a fresh browser context and fresh game per test.
- Ensure acceleration changes scheduling only, never content or rules.

## 6. Validation commands

The implementation must provide these stable scripts:

```bash
npm ci
npm run format:check
npm run typecheck
npm run lint
npm run validate:content
npm run test:unit
npm run test:simulation
npm run test:integration
npm run test:coverage
npm run build
npm run test:browser
npm run validate
```

`npm run validate` is the clean aggregate gate: format check, typecheck, lint, content validation, all Vitest suites, coverage, production build, and Playwright Chromium.

`npm ci` installs a project-local Playwright Chromium, and the browser suite always includes a real toolchain smoke. A clean validation therefore proves that Chromium launches instead of passing solely because no browser tests were found.

## 7. Objective completion criteria

Completion evidence must show:

- one validated map, two towers, three enemies, and five waves;
- repeated deterministic runs with identical canonical results;
- a passing Reference Victory and No-Defense Defeat;
- exact economy ledger, build rejection, and upgrade effect;
- tested Frontmost Enemy tie-break and full tick order;
- pause equivalence and canonical restart from all relevant states;
- tested Defeat precedence and terminal-outcome immutability;
- passing unit, simulation, integration, production build, and browser suites;
- no browser console or runtime errors;
- a keyboard-only core-loop journey, accessibility smoke, and recorded manual gameplay evaluation;
- no skipped or weakened tests;
- exact commands, test counts, coverage, scenario terminal ticks, and known gaps in the final handoff.

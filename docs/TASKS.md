# Implementation Task DAG

## 1. Roles

- **Lead Orchestrator (LO):** assigns ownership, protects dependency order and shared contracts, resolves cross-task conflicts, and approves integration.
- **Foundation Implementer (FI):** owns repository/toolchain configuration only.
- **Contracts Implementer (CI):** owns public domain/content contracts and validator interfaces.
- **Content Implementer (CO):** owns production map and balance data.
- **Simulation Implementer — Waves (SW):** owns wave scheduling and movement.
- **Simulation Implementer — Economy (SE):** owns building and upgrading towers.
- **Simulation Implementer — Combat (SC):** owns targeting, cooldowns, damage, armor, and rewards.
- **Simulation Integrator (SI):** owns canonical state creation, `stepGame`, lifecycle, invariants, and system ordering.
- **Application Implementer (AI):** owns clock, game runtime, controller, and composition.
- **View/Rendering Implementer (VR):** owns selectors, Canvas projection, viewport, geometry, and effects.
- **UI/Input Implementer (UI):** owns DOM UI, semantic input mapping, and styles.
- **Test Implementer (TI):** owns independent fixtures, simulation/integration/browser tests, and coverage configuration.
- **Reviewer (RV):** reviews correctness, boundaries, tests, and scope; must not be the task's primary implementer when another agent is available.
- **Evaluator (EV):** runs clean validation, deterministic scenarios, browser journeys, and the gameplay rubric. Evaluation is independent of implementation.

One person or agent may perform multiple roles sequentially, but a role name identifies ownership and review intent.

## 2. DAG

```text
T01 Toolchain
  └─ T02 Contracts and schemas
      ├─ T03 Production content
      └─ T04 Canonical state and fixtures
          ├─ T05 Waves and movement ─┐
          ├─ T06 Economy ────────────┼─ T08 Step/lifecycle integration
          └─ T07 Combat ─────────────┘        ├─ T09 Reference simulations
                                             ├─ T10 Clock/runtime/controller
                                             └─ T11 Selectors/view models
                                                  ├─ T12 Canvas/input
                                                  └─ T13 DOM UI
                                   T10 + T11 + T12 + T13 ── T14 Bootstrap/integration
                                   T09 + T14 ────────────── T15 Test completion
                                   T14 + T15 ────────────── T16 Browser E2E
                                   T09 + T16 ────────────── T17 Gameplay evaluation
                                   T15 + T16 + T17 ──────── T18 Final audit
```

## 3. Task specifications

### T01 — Initialize the TypeScript web toolchain

- **Depends on:** none.
- **Implementation:** FI.
- **Review:** RV.
- **Evaluation:** EV verifies a clean install and empty test/build baseline.
- **Likely files:** `package.json`, `package-lock.json`, `tsconfig*.json`, `vite.config.ts`, `vitest.config.ts`, `playwright.config.ts`, `eslint.config.js`, `.prettierrc*`, `.gitignore`, minimal `index.html`, test setup.
- **Acceptance criteria:**
  - Strict TypeScript, Vite, Vitest, Playwright Chromium, ESLint, and Prettier are configured.
  - Every command promised by `AGENTS.md` exists, even if some suites are initially empty.
  - Production and test-build modes are distinguishable.
  - No gameplay or production simulation code is included.
- **Validation:**

```bash
npm ci
npm run format:check
npm run typecheck
npm run lint
npm run build
```

### T02 — Define content and simulation public contracts

- **Depends on:** T01.
- **Implementation:** CI.
- **Review:** SI and RV.
- **Evaluation:** TI compiles contract-consumer examples without private imports.
- **Likely files:** `src/content/schema.ts`, `src/simulation/public.ts`, `src/simulation/types.ts`, `src/simulation/commands.ts`, `src/simulation/events.ts`, `src/app/ports.ts`, focused type tests.
- **Acceptance criteria:**
  - Types cover the five Game Status values, separate Pause status, all commands/events, integer units, map, pads, towers, enemies, upgrades, and wave entries.
  - Public API exposes creation, one-tick stepping, and read views without DOM types.
  - Command and entity IDs have explicit stable representations.
  - Module imports obey `ARCHITECTURE.md`.
- **Validation:**

```bash
npm run format:check
npm run typecheck
npm run lint
npm run test:unit
```

### T03 — Implement and validate production content

- **Depends on:** T02.
- **Implementation:** CO.
- **Review:** RV with product-rule checklist.
- **Evaluation:** TI validates counts, schedules, references, and exact totals independently.
- **Likely files:** `src/content/validateContent.ts`, `src/content/gameContent.ts`, `src/content/maps/firstMap.ts`, `src/content/towers/towerDefinitions.ts`, `src/content/enemies/enemyDefinitions.ts`, `src/content/waves/waveDefinitions.ts`, `tests/unit/content*.test.ts`.
- **Acceptance criteria:**
  - The exact map, eight pads, two tower definitions, three enemy definitions, economy, and five expanded wave schedules match `PRODUCT.md`.
  - Validation reports content ID and property path for structural and semantic errors.
  - Equal-tick wave ordering is explicit and stable.
  - Content is immutable and contains no runtime wave formulas.
- **Validation:**

```bash
npm run validate:content
npm run test:unit -- content
npm run typecheck
npm run lint
```

### T04 — Create canonical state, geometry primitives, and test fixtures

- **Depends on:** T02.
- **Implementation:** SI for production state/geometry; TI for test builders in separate files.
- **Review:** RV.
- **Evaluation:** EV compares restart/fresh initial serialization.
- **Likely files:** `src/simulation/createGame.ts`, `src/simulation/invariants.ts`, shared pure path helpers, `tests/simulation/fixtures/builders.ts`, `tests/unit/createGame*.test.ts`, `tests/unit/geometry*.test.ts`.
- **Acceptance criteria:**
  - `createGame` produces the complete canonical initial state with deterministic IDs and counters.
  - Path Progress/position and squared-distance helpers use documented integer units.
  - Fixture builders default to valid data and require explicit IDs where order matters.
  - Canonical state is JSON-serializable and input data is not mutated.
- **Validation:**

```bash
npm run test:unit -- createGame geometry
npm run test:coverage
npm run typecheck
npm run lint
```

### T05 — Implement wave scheduling, enemy movement, and leaks

- **Depends on:** T03 and T04.
- **Implementation:** SW.
- **Review:** SI and RV.
- **Evaluation:** TI adds boundary scenarios without editing production systems.
- **Likely files:** `src/simulation/systems/waves.ts`, `src/simulation/systems/movement.ts`, focused unit tests.
- **Acceptance criteria:**
  - All schedules spawn once, in declared order, at exact relative ticks.
  - Movement uses scalar integer progress and ascending spawn IDs.
  - Exact or exceeded path length leaks once, deals exact damage, and gives no reward.
  - Module exposes deterministic operations to the later step integrator and does not decide global system order.
- **Validation:**

```bash
npm run test:unit -- waves movement
npm run test:coverage
npm run typecheck
npm run lint
```

### T06 — Implement tower build, upgrade, and economy rules

- **Depends on:** T03 and T04.
- **Implementation:** SE.
- **Review:** SI and RV.
- **Evaluation:** TI owns an independent Currency-ledger scenario.
- **Likely files:** `src/simulation/systems/commands.ts`, `src/simulation/systems/economy.ts`, focused unit tests.
- **Acceptance criteria:**
  - Build Tower and Upgrade Tower enforce Game Status, Build Pad occupancy, Build Cost or Upgrade Cost, and maximum Tower Level; Pause remains application-runtime state and paused intents never enter the simulation command queue.
  - Rejection reasons are explicit; rejected commands are atomic and preserve Currency.
  - Currency never becomes negative.
  - Upgrades replace complete stats and preserve an already scheduled cooldown.
- **Validation:**

```bash
npm run test:unit -- commands economy
npm run test:coverage
npm run typecheck
npm run lint
```

### T07 — Implement targeting and combat

- **Depends on:** T03 and T04.
- **Implementation:** SC.
- **Review:** SI and RV.
- **Evaluation:** TI owns tie-break, armor, splash, and reward-uniqueness scenarios.
- **Likely files:** `src/simulation/systems/targeting.ts`, `src/simulation/systems/combat.ts`, focused unit tests.
- **Acceptance criteria:**
  - Range/Splash Radius boundaries are inclusive and integer-based.
  - Targeting selects the Frontmost Enemy by greatest Path Progress, then earlier Spawn as represented by the lowest spawn ID.
  - Towers process by build-pad ID; cooldown semantics match `PRODUCT.md`.
  - Bolt Tower Armor interaction, Cannon Tower Splash Damage, victim snapshots, Destroy Enemy, and exactly one Reward per destroyed Enemy are exact.
- **Validation:**

```bash
npm run test:unit -- targeting combat
npm run test:coverage
npm run typecheck
npm run lint
```

### T08 — Integrate `stepGame`, lifecycle, and total ordering

- **Depends on:** T05, T06, and T07.
- **Implementation:** SI only.
- **Review:** CI, RV, and TI.
- **Evaluation:** EV inspects an event trace for representative boundary ticks.
- **Likely files:** `src/simulation/stepGame.ts`, `src/simulation/systems/lifecycle.ts`, `src/simulation/invariants.ts`, `src/simulation/public.ts`, integration-focused simulation tests.
- **Acceptance criteria:**
  - The authoritative nine-phase tick order is implemented in one composition point.
  - Preparation, Defense, Intermission, wave skip/start, Defeat precedence, Victory, and terminal-outcome immutability are exact.
  - Commands sort by tick/sequence and wrong-tick commands cannot apply.
  - Development invariants detect invalid balances, IDs, entities, and transitions.
- **Validation:**

```bash
npm run test:unit
npm run test:simulation
npm run test:coverage
npm run typecheck
npm run lint
```

### T09 — Build deterministic scenario runner and verify balance

- **Depends on:** T08.
- **Implementation:** TI.
- **Review:** RV and CO; SI reviews only harness/API usage.
- **Evaluation:** EV repeats runs and audits ledgers.
- **Likely files:** `src/simulation/replay.ts` if production-neutral support is justified, `tests/simulation/harness.ts`, `tests/simulation/fixtures/*.json`, `tests/simulation/golden/*.test.ts`.
- **Acceptance criteria:**
  - One-tick and batch advancement are equivalent.
  - No-Defense Defeat, Reference Victory, economy ledger, tie, upgrade, final-wave, and terminal-precedence scenarios exist.
  - The Reference Victory issues its listed actions at the first command boundary of each Intermission, never uses `Start Next Wave`, and advances through all 240 unpaused Intermission ticks.
  - Reference Victory finishes with at least 8 health within 8,400 unpaused simulation ticks measured from the start of wave 1, including Intermissions and excluding Preparation.
  - Repeated canonical state/event output is byte-identical.
  - If initial balance fails, the task stops for a recorded content decision; assertions are not weakened.
  - Under D-034, the first correction keeps all non-Tower content and the Reference Victory command tape fixed and may tune only Tower Damage, Attack Interval, Range, and Splash Radius; failure within that envelope requires another decision.
- **Validation:**

```bash
npm run test:simulation
npm run test:simulation -- --maxWorkers=1
npm run test:coverage
npm run validate:content
```

### T10 — Implement fixed clock, game runtime, and controller

- **Depends on:** T08.
- **Implementation:** AI.
- **Review:** SI and RV.
- **Evaluation:** TI uses fake time to verify exact step counts.
- **Likely files:** `src/app/FixedStepClock.ts`, `src/app/GameRuntime.ts`, `src/app/GameController.ts`, `src/app/ports.ts`, integration tests.
- **Acceptance criteria:**
  - The bounded accumulator steps exactly at 20 Hz and uses injected time.
  - Pause stops scheduling with no catch-up; visibility loss pauses; resume is explicit.
  - Restart clears accumulator, queue, sequence, selection, effects, and state.
  - Intents become ordered next-boundary commands; UI cannot mutate simulation directly.
- **Validation:**

```bash
npm run test:unit -- clock
npm run test:integration -- runtime controller
npm run typecheck
npm run lint
```

### T11 — Implement selectors and UI view models

- **Depends on:** T08.
- **Implementation:** VR.
- **Review:** UI and RV.
- **Evaluation:** TI verifies every HUD/disabled-state mapping.
- **Likely files:** `src/simulation/selectors.ts`, `src/ui/UiViewModel.ts`, focused unit tests.
- **Acceptance criteria:**
  - Read views expose only required immutable geometry/status.
  - HUD, Enemy count, Tower stats, Build Cost, Upgrade Cost, Affordable status, maximum Tower Level, and action availability derive from authoritative state/content.
  - UI text is English and matches `PRODUCT.md`.
  - No rule is duplicated in presentation.
- **Validation:**

```bash
npm run test:unit -- selectors viewModel
npm run typecheck
npm run lint
```

### T12 — Implement Canvas renderer and pointer/keyboard mapping

- **Depends on:** T03 and T11.
- **Implementation:** VR for rendering; UI for input adapters, with disjoint files.
- **Review:** RV.
- **Evaluation:** TI checks projection/hit-testing and a render smoke.
- **Likely files:** `src/rendering/*`, `src/input/*`, rendering/input unit tests.
- **Acceptance criteria:**
  - Map, path, pads, towers, enemies, health, selection, legend cues, and attack effects use simple geometry.
  - Visuals do not rely on color alone.
  - Resize/DPR affect only projection, not simulation.
  - Pointer input resolves stable IDs; keyboard input emits semantic intents.
  - Keyboard input can select every Build Pad and reaches the same selection behavior as pointer input.
  - No production rule or state mutation exists in rendering/input.
- **Validation:**

```bash
npm run test:unit -- rendering input
npm run typecheck
npm run lint
npm run build
```

### T13 — Implement DOM HUD, build panel, and overlays

- **Depends on:** T10 and T11.
- **Implementation:** UI.
- **Review:** RV and VR.
- **Evaluation:** TI uses DOM integration tests and keyboard smoke.
- **Likely files:** `src/ui/Hud.ts`, `src/ui/BuildPanel.ts`, `src/ui/Overlay.ts`, `src/styles/main.css`, DOM integration tests.
- **Acceptance criteria:**
  - Every HUD field/action and reason text from `PRODUCT.md` is present.
  - Keyboard-reachable semantic controls expose all Build Pads and the complete core loop without relying on pointer input.
  - Native semantic controls have stable accessible names and visible focus.
  - Pause/Victory/Defeat overlays expose status and Restart Game without relying on Canvas.
  - At 1280 × 720 CSS pixels, the layout keeps the complete playfield usable and every required control visible, non-overlapping, and accessible.
- **Validation:**

```bash
npm run test:integration -- ui
npm run format:check
npm run typecheck
npm run lint
npm run build
```

### T14 — Compose and integrate the browser application

- **Depends on:** T10, T11, T12, and T13.
- **Implementation:** AI only for composition files.
- **Review:** SI, VR, UI, and RV.
- **Evaluation:** EV performs a short manual smoke before E2E work.
- **Likely files:** `src/app/bootstrap.ts`, `index.html`, minimal composition wiring, integration tests.
- **Acceptance criteria:**
  - Controller, clock, input, Canvas renderer, and DOM UI work through documented ports.
  - A player can build towers, upgrade towers, start waves, pause/resume, restart, achieve victory, and suffer defeat.
  - No layer bypasses the public simulation API.
  - Normal smoke produces no console or runtime errors.
- **Validation:**

```bash
npm run test:integration
npm run typecheck
npm run lint
npm run build
```

### T15 — Complete unit, simulation, integration, and coverage gates

- **Depends on:** T09 and T14.
- **Implementation:** TI.
- **Review:** RV plus each module owner for factual mismatches.
- **Evaluation:** EV runs from a clean install.
- **Likely files:** `tests/unit/**`, `tests/simulation/**`, `tests/integration/**`, `vitest.config.ts`, coverage configuration.
- **Acceptance criteria:**
  - Every item in the `TEST_STRATEGY.md` feature matrix below browser level is covered.
  - Pure simulation reaches at least 90% branch coverage.
  - Tests use fake time/exact ticks and have no arbitrary gameplay sleeps.
  - Production content and both canonical scenarios are direct regression gates.
- **Validation:**

```bash
npm ci
npm run validate:content
npm run test:unit
npm run test:simulation
npm run test:integration
npm run test:coverage
```

### T16 — Add guarded browser seam and Playwright journeys

- **Depends on:** T14 and T15.
- **Implementation:** TI; AI owns the minimal guarded hook file if production composition changes.
- **Review:** RV and SI.
- **Evaluation:** EV runs Playwright in a fresh Chromium context and audits production bundle absence.
- **Likely files:** test-only app hook, `tests/browser/**`, `playwright.config.ts`, test IDs only where roles are insufficient.
- **Acceptance criteria:**
  - All required browser journeys in `TEST_STRATEGY.md` pass without real-time match waits.
  - A keyboard-only journey covers Build Pad selection, Build Tower, Upgrade Tower, Wave controls, Pause, Resume, and Restart Game.
  - The canonical Playwright viewport is 1280 × 720 CSS pixels and directly verifies layout fit at that size.
  - Tests fail on console/runtime errors and use semantic locators.
  - `snapshot`/`advanceTicks` use real rules and cannot inject state or force results.
  - `window.__TD_TEST__` is absent from the production build.
- **Validation:**

```bash
npm run build
npm run test:browser
npm run test:browser -- --project=chromium
```

### T17 — Perform independent gameplay and accessibility evaluation

- **Depends on:** T09 and T16.
- **Implementation:** none; evaluation-only task.
- **Review:** LO reviews evidence.
- **Evaluation:** EV, who did not implement balance or UI.
- **Likely files:** `docs/evaluation/RESULTS.md`, reviewed screenshots or Playwright artifacts if retained.
- **Acceptance criteria:**
  - The release build is evaluated against every manual rubric item.
  - Reference Victory/Defeat terminal ticks, health, currency, usability notes, keyboard results, and console status are recorded.
  - Any failure becomes a new narrowly scoped task; the evaluator does not silently fix it.
- **Validation:**

```bash
npm run build
npm run test:simulation
npm run test:browser
```

### T18 — Final scope, architecture, and completion audit

- **Depends on:** T15, T16, and T17.
- **Implementation:** LO coordinates only approved fixes through their owning roles.
- **Review:** RV.
- **Evaluation:** EV runs the final clean gate.
- **Likely files:** documentation/evidence updates; production files only through a newly assigned corrective task.
- **Acceptance criteria:**
  - Required features exist and exclusions remain excluded.
  - Imports and ownership obey architecture boundaries.
  - Every material deviation is in `DECISIONS.md`.
  - No skipped/weakened tests or unexplained golden changes remain.
  - Final evidence includes commands, counts, coverage, deterministic results, browser result, manual rubric, and known gaps.
- **Validation:**

```bash
npm ci
npm run validate
```

## 4. Parallel and sequential execution

Safe parallel groups:

- After T02: **T03 and T04** may run in parallel because production content and canonical state/fixtures have separate ownership.
- After T03 and T04: **T05, T06, and T07** may run in parallel. Each owns separate system files and focused tests; none edits `stepGame.ts`.
- After T08: **T09, T10, and T11** may run in parallel. The public simulation contract is frozen for that group.
- After T10 and T11: the rendering part of **T12** and **T13** may run in parallel; input and UI owners coordinate shared intent types before editing.

Required sequential gates:

- T01 precedes every code task.
- T02 freezes contracts before content/state/system work.
- T08 is a single-owner integration task after all three simulation systems.
- T09 must verify balance before canonical balance values are treated as stable.
- T14 is a single-owner composition task after browser-facing modules.
- T15 precedes T16 so E2E does not compensate for missing domain/integration coverage.
- T17 is independent evaluation after browser flows pass.
- T18 is last.

High-contention files with exactly one active owner at a time:

- `package.json` and tool configs: FI until explicitly handed off.
- `src/content/schema.ts`: CI.
- `src/content/gameContent.ts`: CO.
- `src/simulation/public.ts` and `src/simulation/stepGame.ts`: SI after contract handoff.
- `src/app/GameController.ts` and `src/app/bootstrap.ts`: AI.
- `src/ui/UiViewModel.ts`: VR until handed to UI.
- `docs/DECISIONS.md`: LO or explicitly designated decision recorder.

## 5. First three implementation tasks

1. **T01 — Toolchain**, performed by the Foundation Implementer.
2. **T02 — Contracts and schemas**, performed by the Contracts Implementer after T01.
3. After T02, start **T03 — Production content** with the Content Implementer and **T04 — Canonical state/fixtures** with the Simulation Integrator and Test Implementer in parallel.

If “first three” is counted strictly by task ID, they are T01, T02, and T03. Operationally, T04 should begin alongside T03 because the DAG makes that safe.

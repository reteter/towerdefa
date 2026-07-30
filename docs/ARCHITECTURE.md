# Architecture

## 1. Architectural goals

The architecture must make the game deterministic, headlessly executable, browser-independent at the rules layer, and small enough to understand in one review. The governing dependency flow is:

```text
content schema/data ──> deterministic simulation ──> read-only view
                                  ^
                                  |
browser input ──> app/controller commands
                                  |
                    Canvas renderer + DOM UI
```

The simulation is the product core. Rendering cadence, input event timing, viewport size, and DOM state must not influence outcomes.

## 2. Proposed stack

- TypeScript with strict compiler options.
- Vite for development and production builds.
- Vanilla DOM for controls and status.
- Canvas 2D for the playfield and geometric placeholder graphics.
- Vitest for unit, simulation, and integration tests.
- Playwright with Chromium for browser tests.
- ESLint and Prettier for static quality and formatting.
- npm with a committed lockfile and `npm ci` in clean validation.

Do not add a UI framework, ECS, physics engine, state store, schema library, or backend unless a recorded decision demonstrates a concrete need.

## 3. Repository layout

```text
docs/
  PRODUCT.md
  ARCHITECTURE.md
  TEST_STRATEGY.md
  DECISIONS.md
  TASKS.md
src/
  app/
    bootstrap.ts
    GameController.ts
    GameRuntime.ts
    FixedStepClock.ts
    ports.ts
  content/
    schema.ts
    validateContent.ts
    gameContent.ts
    maps/firstMap.ts
    towers/towerDefinitions.ts
    enemies/enemyDefinitions.ts
    waves/waveDefinitions.ts
  simulation/
    public.ts
    types.ts
    commands.ts
    events.ts
    createGame.ts
    stepGame.ts
    selectors.ts
    invariants.ts
    replay.ts
    systems/
      commands.ts
      waves.ts
      targeting.ts
      combat.ts
      movement.ts
      economy.ts
      lifecycle.ts
  rendering/
    CanvasRenderer.ts
    geometry.ts
    viewport.ts
    effects.ts
  input/
    PointerInput.ts
    KeyboardInput.ts
    InputMapper.ts
  ui/
    Hud.ts
    BuildPanel.ts
    Overlay.ts
    UiViewModel.ts
  styles/main.css
tests/
  unit/
  simulation/
    fixtures/
    golden/
  integration/
  browser/
```

These are ownership boundaries, not a requirement to create an empty file for every name. Closely related small functions may stay together until separation improves clarity.

## 4. Module boundaries and dependency rules

### 4.1 `content`

Owns immutable type definitions and all authoritative map, tower, enemy, economy, and wave data.

- Content data depends only on `content/schema.ts`.
- `validateContent()` performs structural and cross-reference checks.
- Product constants may not be duplicated in simulation or UI.
- Runtime formula generation is forbidden for production waves; declared schedules are expanded and inspectable.

### 4.2 `simulation`

Owns all authoritative game rules and state.

- Depends only on TypeScript/platform-independent utilities and content schema types.
- Has no DOM, Canvas, `window`, timers, `Date`, `performance`, storage, network, locale, or randomness.
- Application code imports only `simulation/public.ts`, not private systems.
- All state transitions happen through ordered commands and `stepGame`.
- Input state and content are treated as immutable. A private per-tick draft may be mutable but cannot escape.

### 4.3 `app`

Is the composition root and lifecycle coordinator.

- Owns the fixed-step clock, command sequence allocation, pause state, controller, and subscriptions.
- Translates semantic intents into commands for a tick boundary.
- May depend on all layers; no other layer may depend on `app`.
- Restart replaces the current game rather than reversing mutations.

### 4.4 `input`

Maps browser interactions to semantic intents and stable pad/tower IDs. Pointer and keyboard routes emit the same semantic intents. It does not make game-rule decisions or mutate simulation.

### 4.5 `rendering`

Reads a `GameView` and draws the map, path, pads, towers, enemies, health bars, selection, and transient effects.

- Canvas resizing and device-pixel-ratio logic affect only viewport transforms.
- Composition supplies measured CSS canvas dimensions and device-pixel ratio to the renderer's sizing seam; the renderer sets backing-store dimensions and exposes its resulting viewport for input projection.
- The canonical minimum viewport is 1280 × 720 CSS pixels; physical pixels and device-pixel ratio do not alter this layout contract.
- Visual interpolation and effects are non-authoritative. Attack effects capture immutable logical endpoints from the recent event plus adjacent read views, so they remain visible when a lethal attack removes its Target. When a Target spawns and is destroyed within one tick, the effect adapter derives its endpoint from that tick's Spawn event and immutable Path geometry.
- The renderer cannot issue commands or mutate simulation.

### 4.6 `ui`

Owns DOM presentation and accessible controls.

- Consumes view models and an application facade.
- Does not keep authoritative copies of currency, health, waves, or lifecycle.
- Button disabled states are guidance; simulation still validates every command.
- Game Status and other critical values must remain available as text, not only Canvas pixels or color.

## 5. Public contracts

Representative contracts are intentionally small:

```ts
export type GameStatus = "preparation" | "defense" | "intermission" | "victory" | "defeat";

export type PauseStatus = "active" | "paused";

export interface GameState {
  readonly tick: number;
  readonly status: GameStatus;
  readonly currency: number;
  readonly baseHealth: number;
  readonly nextEntityId: number;
  readonly currentWaveIndex: number;
  readonly wave: WaveRuntimeState;
  readonly towers: Readonly<Record<number, TowerState>>;
  readonly enemies: Readonly<Record<number, EnemyState>>;
}

export type GameCommand =
  | { readonly type: "buildTower"; readonly padId: string; readonly towerType: TowerTypeId }
  | { readonly type: "upgradeTower"; readonly towerId: number }
  | { readonly type: "startWave" };

export interface ScheduledCommand {
  readonly tick: number;
  readonly sequence: number;
  readonly command: GameCommand;
}

export interface StepResult {
  readonly state: GameState;
  readonly events: readonly GameEvent[];
}

export function createGame(content: GameContent): GameState;
export function stepGame(
  state: GameState,
  commands: readonly ScheduledCommand[],
  content: GameContent,
): StepResult;
export function createGameView(state: GameState, content: GameContent): GameView;
```

`GameEvent` is a discriminated union covering command rejection, tower builds, upgrades, spawns, attacks, damage, enemy destruction, leaks, wave transitions, victory, and defeat. Events are observability output and render-effect input; consumers cannot feed them back into rules.

The simulation also exposes pure command-capability queries. Economy and lifecycle systems
consume the same queries that selectors project into immutable `GameView` action read models.
Each capability reports `enabled` plus the canonical `CommandRejectionReason`; Build and
Upgrade views additionally expose their authoritative Cost, Affordable, and maximum-level
metadata. Presentation translates causes into text but does not re-evaluate gameplay rules.

The application exposes:

```ts
export interface GameApp {
  getSnapshot(): ApplicationSnapshot;
  dispatch(intent: AppIntent): void;
  subscribe(listener: (snapshot: ApplicationSnapshot) => void): () => void;
}
```

Selection and hover are application/presentation state, not simulation state.
`ApplicationSnapshot` also carries app-owned capabilities for selection, ordinary intents,
Pause, Resume, and Restart Game. This composition layers Pause over simulation capabilities
without adding Pause to Game Status, and the runtime/controller consume the same app capability
results exposed to presentation.
It also projects a defensively cloned, deeply frozen `recentEvents` list and the preceding
`GameView` only for presentation consumers such as transient effects. The snapshot operation
does not freeze or mutate simulation-owned events; neither presentation value can feed back
into simulation.

## 6. Content model

```ts
export interface GameContent {
  readonly tickRate: 20;
  readonly map: MapDefinition;
  readonly towers: Readonly<Record<TowerTypeId, TowerDefinition>>;
  readonly enemies: Readonly<Record<EnemyTypeId, EnemyDefinition>>;
  readonly waves: readonly WaveDefinition[];
  readonly economy: EconomyDefinition;
}
```

Use `satisfies` for compile-time shape checks and a focused custom validator for:

- exactly one map, two towers, three enemies, and five waves;
- unique stable IDs and build pads;
- valid references and contiguous levels;
- positive integer stats and nonnegative sorted spawn ticks;
- path and pads inside declared bounds, except the intentional off-board spawn;
- all enemy types used;
- reachable upgrades and finite, non-deadlocking content.

A schema package is not justified for fixed in-repository data.

## 7. Determinism model

- Fixed simulation frequency is 20 Hz; `requestAnimationFrame` only drives presentation and a bounded accumulator.
- Commands execute only at tick boundaries and sort by explicit sequence.
- Entity IDs increase monotonically from the same initial value after every restart.
- Entity queries sort explicitly whenever order affects results.
- Target priority is the Frontmost Enemy: greatest Path Progress, then earlier Spawn as represented by the lowest spawn ID.
- Tower order is ascending build-pad ID.
- All durations and gameplay quantities are integers.
- Path Progress is scalar integer fixed-point, 20 units per logical pixel.
- Range uses squared integer center distances.
- No RNG exists in this slice.
- Initial content plus a tick-stamped command tape reproduces the event stream and canonical state.
- State and command tapes are JSON-serializable. Canonical test serialization sorts keyed collections.

The per-tick order is the order specified in `PRODUCT.md`: commands, spawns, tower attacks and immediate rewards, enemy movement, leaks, lifecycle transitions, counters. No individual system may invent a competing order.

## 8. Clock, pause, intermission, and restart

`FixedStepClock` accepts an injected time source. Production uses a bounded accumulator; tests can advance exact ticks.

- Pausing prevents calls to `stepGame`.
- Pause does not accumulate elapsed time or trigger catch-up on resume.
- Intermission is simulation time and therefore freezes while paused.
- Building and upgrades do not enter the queue while paused.
- Restart discards state, queued commands, command sequence, selection, visual effects, and the clock accumulator, then calls `createGame(content)`.
- Browser visibility loss auto-pauses an active game; returning to the tab requires explicit resume.
- There is no save/load or persistence.

## 9. Rendering and interaction

Canvas 2D renders geometric placeholders:

- line/polygon path;
- distinct pad shapes and selection;
- distinct tower silhouettes;
- Grunt circle, Runner diamond, and Armored Enemy square, with labels/legend so color is not the only cue;
- health bars and brief attack flashes.

DOM renders every actionable control, HUD value, status, and overlay. Every Build Pad has a keyboard-reachable semantic control synchronized with Canvas selection, so Canvas is never the only interaction surface. Pointer hit-testing transforms screen coordinates to logical map coordinates, then resolves stable pad/tower IDs before producing the same selection intent. The entire core loop is operable with keyboard input alone. Layout and viewport transforms must preserve complete playfield usability and access to every required control at 1280 × 720 CSS pixels.

The browser composition uses the UI-owned `td-app-shell`, `td-playfield`, and `td-ui` classes. The shell reserves an exact 960 × 540 Canvas presentation area and at least a 304-pixel control panel separated by at least 16 pixels at the 1280 × 720 minimum viewport. `src/ui/Layout.ts` provides exported constants, CSS-variable application, and a measurement contract that verifies containment and pairwise control non-overlap for composition and tests; rendering owns only Canvas contents. DOM UI action view models expose enumerable immutable semantic action IDs independently of their presentation labels.

## 10. Test seams

The architecture deliberately provides:

- pure `createGame`, `stepGame`, selectors, geometry, and content validation;
- an exact-tick headless scenario runner in test support;
- readable JSON command tapes;
- canonical state/event serialization and an optional small checksum;
- injected time and fake scheduling;
- application, renderer, and UI ports replaceable by spies;
- semantic DOM roles and stable test IDs where roles are insufficient;
- a test-build-only `window.__TD_TEST__` control surface for `snapshot()` and `advanceTicks(n)`.

The browser test surface must be absent from production builds and may only schedule/advance the same production simulation. It cannot alter balances, skip rules, force outcomes, or mutate internal state directly.

## 11. Technical risks

| Risk                                                   | Mitigation                                                                       |
| ------------------------------------------------------ | -------------------------------------------------------------------------------- |
| Initial balance may not satisfy the reference strategy | Execute the headless reference game before UI and record every tuning change     |
| Tick or cooldown off-by-one differences                | Centralize `stepGame` order and test boundary ticks directly                     |
| Browser time affects gameplay                          | Fixed-step clock; exact-tick tests; no wall clock in simulation                  |
| Iteration/removal changes targeting                    | Explicit sorting, snapshot victims, deferred collection changes where needed     |
| Fixed-point path and range disagree with Canvas        | One geometry projection source and integer simulation coordinates                |
| Pause leaves queued work or accumulator time           | Stop scheduling; clear timing baseline; restart clears queues                    |
| Canvas-only controls become inaccessible or flaky      | DOM controls and textual state; Canvas only for playfield                        |
| Golden snapshots become brittle                        | Targeted assertions plus small versioned hashes, not opaque full snapshots alone |
| Content constants drift into systems or tests          | Single `GameContent`; production scenarios read production content               |
| Parallel agents collide in integration files           | Narrow ownership, public contracts first, integration owner merges systems       |
| Scope expands through “small” features                 | Enforce exclusions and require a decision entry before expanding scope           |

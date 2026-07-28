# Tower Defence

The shared language for one deterministic tower-defence game in which towers protect a base from enemies travelling along a fixed path.

## Game lifecycle

**Game**:
One complete attempt beginning in preparation and ending in victory, defeat, or restart.
_Avoid_: Run, session, playthrough, match

**Game Status**:
The game's current phase—preparation, defense, or intermission—or its terminal outcome of victory or defeat.
_Avoid_: Game state, game mode

**Preparation**:
The phase before the first wave in which the player prepares the initial defence.
_Avoid_: Ready, initial build phase

**Defense**:
The phase in which a wave has pending or active enemies.
_Avoid_: Running, combat phase

**Pause**:
A temporary suspension of the current game phase that does not itself become a game phase or terminal outcome.
_Avoid_: Paused phase, paused game state

**Restart Game**:
The player action that abandons the current game and begins a new game in preparation.
_Avoid_: Reset game, replay

## Battlefield

**Map**:
The complete battlefield containing the path, base, and build pads.
_Avoid_: Board, level

**Path**:
The fixed route followed by every enemy from its spawn point to the base.
_Avoid_: Lane, track

**Path Progress**:
The distance an Enemy has travelled from the start of the Path, measured along the Path rather than across the Map.
_Avoid_: Position, distance to base

**Base**:
The destination protected by the player and damaged by leaks.
_Avoid_: Goal, exit

**Build Pad**:
A fixed map location that can hold at most one tower.
_Avoid_: Slot, build slot, tower slot

## Defences

**Tower**:
A defence built on a build pad that automatically attacks eligible enemies.
_Avoid_: Turret, defence unit

**Bolt Tower**:
A tower type specializing in rapid single-target Light Damage.
_Avoid_: Basic tower, rapid tower

**Cannon Tower**:
A tower type specializing in slower Heavy Damage applied as Splash Damage.
_Avoid_: Splash tower, artillery tower

**Tower Level**:
The tower's current position in its linear progression of complete stat sets.
_Avoid_: Tier, rank

**Range**:
The inclusive maximum center-to-center distance between a Tower and an eligible Target.
_Avoid_: Reach, attack radius

**Build Tower**:
The player action that spends currency to create a selected tower on an empty build pad.
_Avoid_: Buy tower, purchase tower, place tower

**Upgrade Tower**:
The player action that spends currency to advance an existing tower by one tower level.
_Avoid_: Level up tower, improve tower

**Attack Interval**:
The minimum elapsed game time between two attacks by the same tower.
_Avoid_: Attack speed, fire rate, cooldown

**Cooldown**:
The remaining game time until a tower becomes eligible to attack again.
_Avoid_: Attack interval, reload time

**Light Damage**:
The damage type reduced by Armor.
_Avoid_: Normal damage, basic damage

**Heavy Damage**:
The damage type unaffected by Armor.
_Avoid_: Armor-piercing damage, cannon damage

**Armor**:
The Armored Enemy's reduction of incoming Light Damage.
_Avoid_: Defence, resistance

**Splash Damage**:
Full damage applied by a Cannon Tower to Enemies within the Splash Radius around its Target.
_Avoid_: Area effect, area damage

**Splash Radius**:
The inclusive maximum center-to-center distance from a Cannon Tower's Target to an Enemy affected by Splash Damage.
_Avoid_: Splash range, area radius

## Enemies

**Enemy**:
An entity that follows the path toward the base and can be attacked by towers.
_Avoid_: Creep, mob, invader, unit

**Grunt**:
The baseline enemy type with no special rule.
_Avoid_: Basic enemy, normal enemy

**Runner**:
The fast, low-health enemy type.
_Avoid_: Fast enemy, scout

**Armored Enemy**:
The high-health enemy type protected against Light Damage.
_Avoid_: Armored, tank, tank enemy

**Spawn**:
An enemy's entry onto the path as part of a wave.
_Avoid_: Creation, deployment

**Pending Enemy**:
An enemy scheduled in the current wave that has not spawned yet.
_Avoid_: Queued enemy, future enemy

**Active Enemy**:
An enemy that has spawned and has neither been destroyed nor leaked.
_Avoid_: Live enemy, on-map enemy

**Frontmost Enemy**:
The eligible Active Enemy with the greatest Path Progress, with an earlier Spawn winning a tie.
_Avoid_: Leading enemy, furthest enemy, enemy closest to base

**Target**:
The Active Enemy selected for one Tower attack.
_Avoid_: Victim, selected unit

**Destroy Enemy**:
The outcome in which damage removes an enemy before it leaks and grants its reward.
_Avoid_: Kill enemy, defeat enemy

**Leak**:
The outcome in which an enemy reaches the base, deals Leak Damage, and leaves the game without granting a Reward.
_Avoid_: Escape, breach

## Progression and economy

**Wave**:
An ordered group of scheduled enemy spawns that must be resolved before progression to the next wave.
_Avoid_: Round, stage

**Resolved Wave**:
A wave with no pending enemies and no active enemies.
_Avoid_: Completed wave, finished wave

**Intermission**:
The bounded period between two waves during which the next wave is pending.
_Avoid_: Break, build phase

**Currency**:
The player's spendable resource for building and upgrading towers.
_Avoid_: Gold, credits, money

**Build Cost**:
The amount of Currency required to Build Tower.
_Avoid_: Purchase price, tower price

**Upgrade Cost**:
The amount of Currency required to Upgrade Tower by one Tower Level.
_Avoid_: Level price, improvement cost

**Affordable**:
A Build Tower or Upgrade Tower action whose Build Cost or Upgrade Cost does not exceed the player's current Currency.
_Avoid_: Purchasable, enough money

**Reward**:
Currency granted exactly once when Destroy Enemy occurs.
_Avoid_: Kill reward, bounty

**Base Health**:
The remaining damage capacity of the base before defeat.
_Avoid_: Lives, base HP

**Leak Damage**:
The amount removed from Base Health when an Enemy leaks.
_Avoid_: Base damage, escape damage

## Outcomes

**Victory**:
The terminal outcome reached after the final wave is resolved while the base still has health.
_Avoid_: Win, completion

**Defeat**:
The terminal outcome reached when base health reaches zero.
_Avoid_: Loss, game over

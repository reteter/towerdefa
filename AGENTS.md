# Project Agent Guide

## Purpose

This project is a deterministic TypeScript tower-defence vertical slice for evaluating multi-agent software-development workflows. Keep changes small, reviewable, and limited to the approved scope.

Documentation, code, comments, tests, commit messages, and player-visible strings are English.

## Authoritative project documents

Read the documents relevant to the task before making changes:

- [`CONTEXT.md`](CONTEXT.md) — canonical domain terminology and words to avoid.
- [`docs/PRODUCT.md`](docs/PRODUCT.md) — product scope, gameplay rules, content, and success criteria.
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — module boundaries, public contracts, dependency rules, and technical risks.
- [`docs/TEST_STRATEGY.md`](docs/TEST_STRATEGY.md) — required test layers, scenarios, quality gates, and completion evidence.
- [`docs/DECISIONS.md`](docs/DECISIONS.md) — accepted assumptions and architectural or gameplay decisions.
- [`docs/TASKS.md`](docs/TASKS.md) — dependency-aware task DAG, ownership, acceptance criteria, and task-specific validation.

When documents disagree, stop the affected work and ask the lead to resolve the conflict in `docs/DECISIONS.md`. Do not silently choose a different rule.

Use the canonical terms from `CONTEXT.md` in documentation, code, tests, and player-facing text. If a task introduces or changes a domain term, update the glossary as soon as the meaning is resolved.

## Non-negotiable rules

- Implement only the assigned task and its acceptance criteria. Do not expand product scope.
- Preserve the deterministic simulation and architecture boundaries defined in `docs/ARCHITECTURE.md`.
- Treat product content and gameplay behavior in `docs/PRODUCT.md` as authoritative.
- Never weaken, skip, delete, or make a test vague merely to make it pass. Fix the implementation, or record and review an intentional specification change.
- Record every material gameplay, architecture, public-contract, content-balance, scope, or validation decision in `docs/DECISIONS.md`.
- Report unrelated bugs, cleanup opportunities, flaky tests, and scope ideas with evidence. Do not implement them within the current task.
- Do not claim a validation command passed unless it was run successfully in the current worktree.

## Working with subagents

- Delegate only concrete, bounded work from `docs/TASKS.md` or an explicitly created corrective task.
- Give each subagent its dependencies, owned files, acceptance criteria, validation commands, and prohibited shared files.
- Read-only agents must not modify files or run mutating commands.
- Parallel changes are allowed only where `docs/TASKS.md` marks them safe or the lead explicitly approves them.
- Assign a single active owner to every shared contract and high-contention file.
- Implementation subagents must not review or approve their own work.
- The Orchestrator must appoint a separate subagent to review and validate each implementation task. The Orchestrator coordinates and resolves disputes but does not substitute its own review or validation for this independent check.
- Review and validation subagents may run the required validation commands, but they must not edit tracked files, commit changes, or silently broaden their role into implementation.
- Evaluators should be independent of the feature under evaluation when another agent is available.
- Every agent reports changed files, commands and results, assumptions, risks, and unrelated findings.

## Git and pull-request workflow

- Every task, issue, or implementation package assigned by the Orchestrator is developed on its own branch.
- Do not commit directly to `main` or push implementation changes directly to `main`.
- The implementation subagent commits its own completed work on the task branch so that the reviewer can inspect a stable commit and its diff against the designated base.
- If review finds issues, the implementation subagent addresses them and creates another commit on the same branch. The Orchestrator then appoints a subagent to repeat the affected review and validation.
- After independent review and validation pass, the Orchestrator pushes the branch and creates a ready-for-review pull request. Implementation and review subagents must not create pull requests.
- Pull requests must not be drafts. The user performs the squash merge; agents must not merge pull requests or enable automatic merging.
- Dependent work starts from the updated `main` after the user completes the squash merge. Branches for explicitly parallel-safe tasks may share the same approved base, provided their ownership does not overlap.
- Do not force-push or rewrite published branch history unless the user explicitly authorizes it.

## Development and validation

Use the narrowest relevant commands during development. The project maintains these standard entry points:

```bash
npm ci
npm run dev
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

Task-specific commands and expected evidence are defined in `docs/TASKS.md`. The complete quality gate is `npm run validate`.

## Review expectations

Review changes against both the originating task and the authoritative documents. Check:

- specification fidelity and absence of scope creep;
- architecture and dependency-boundary compliance;
- deterministic behavior and explicit ordering;
- meaningful success, failure, and boundary tests;
- test integrity and absence of unexplained golden-result changes;
- required documentation and decision-log updates;
- relevant validation output.

Findings should identify the affected location, severity, evidence, and violated requirement.

## Definition of done

A task is complete only when:

- all acceptance criteria in `docs/TASKS.md` are met;
- relevant tests and validation commands pass;
- implementation, tests, and documentation agree;
- material decisions are recorded;
- reviewer findings are resolved or explicitly accepted by the lead;
- no tests were weakened and no unrelated changes were bundled;
- the handoff reports validation evidence, assumptions, and remaining risks.

The project is complete only when the final task and evaluation criteria in `docs/TASKS.md` and `docs/TEST_STRATEGY.md` are satisfied.

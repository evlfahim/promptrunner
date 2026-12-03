# PromptRunner

A browser endless runner where your **typed prompt** — not your reflexes — decides survival.
A context-limited planner only sees a small window of the track, so precise, well-timed prompts
(`3 right, jump high`) beat vague ones, and every run is scored on prompt quality.

## Quick start

```bash
npm install
npm run dev      # start the dev server (Vite)
```

Open the printed local URL (usually http://localhost:5173).

Other scripts:

```bash
npm run build    # typecheck + production build into dist/
npm test         # run the unit test suite (node:test)
npm run typecheck
```

## How to play

1. Press **Start** (or Enter) to begin a run.
2. Type a natural-language command into the prompt box and submit (Enter / Send).
   Examples: `3 right`, `jump`, `2 right, jump high`, `wait`.
3. The local planner turns your prompt into actions using only the visible window
   (player position, nearby tokens/bugs/gaps) — it cannot see the whole track,
   so precise prompts compensate for the limited view.
4. Collect tokens, avoid bugs, jump gaps, reach the goal flag.
5. Each command is graded (specificity, timing, action match) and feeds the run score
   and a **prompt grade** (S/A/B/C).

### Controls

| Key | Action |
| --- | --- |
| ArrowRight / D | Move right |
| ArrowUp / W / Space | Jump |
| Shift + Space / ArrowUp / W | High jump |
| ArrowDown / S | Wait |
| Enter | Submit prompt / focus prompt box |
| R | Restart run |
| N | New run |

### Seeded runs

Every run is deterministic for a given seed. Pass `?seed=my-seed` in the URL to pick a seed,
or use the replay panel to re-run a previous seed. History is persisted in `localStorage`.

## Architecture

```
src/core/      DOM-free, framework-free TypeScript engine
  types.ts       core types (actions, track, player, state)
  rng.ts         seeded RNG (hashSeed, mulberry32, Rng)
  track.ts       procedural seeded track generator
  player.ts      physics: walk/jump/gravity, collisions
  planner.ts     rule-based planner: parses prompts using only the visible window
  score.ts       prompt-quality scoring (per command + per run)
  game.ts        Game class: step loop, run state machine, history, replay
  llm.ts         optional LLM planner adapter (fetch + graceful fallback)
  persistence.ts history load/save (injected StorageLike)
src/ui/        thin browser shell (canvas renderer, HUD, prompt box, history panel)
tests/         node:test unit tests
```

The core has **zero runtime dependencies** and no DOM imports. The browser shell is a thin adapter.

## Optional LLM planner

`src/core/llm.ts` can POST `{prompt, window}` to a local endpoint (e.g. a local LLM server).
On any failure (no endpoint, timeout, bad response) it falls back to the rule-based planner
and never throws.

```ts
import { createLLMPlanner } from './src/core/llm.ts';
const planner = createLLMPlanner({ endpoint: 'http://localhost:11434/api/prompt' });
const actions = await planner.plan(window, '3 right, jump');
```

## Turning the core into a plugin

The core is a pure TypeScript library — no DOM, no browser APIs.

### npm package

```bash
npm pack   # or publish your own build
```

```ts
import { Game } from 'prompt-runner';
const game = new Game({ seed: 'demo' });
game.start();
game.submitPrompt('3 right, jump');
game.step();
console.log(game.state);
```

### Browser extension / VS Code webview

Import `src/core/` directly (or the built package) and drive `Game` from your extension's
UI layer — the core exposes `state`, `visibleWindow()`, `submitPrompt()`, `step()`,
`keyboardAction()`, `historyList`, `replay(seed)`, `restart()`, `newRun(seed)`.

## Testing

```bash
npm test
```

Tests use `node:test` with TypeScript type-stripping and cover RNG determinism, track
generation, physics, planner parsing, scoring, the full game loop, LLM fallback,
persistence, and keyboard actions.

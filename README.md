# PromptRunner

**A browser endless runner where your typed prompt — not your reflexes — decides survival.**

A context-limited planner only sees a small window of the track, so precise, well-timed prompts (`3 right, jump high`) beat vague ones — and every run is scored on prompt quality.

![Desktop screenshot](docs/screenshots/desktop.png)

![Mobile screenshot](docs/screenshots/mobile.png)

## Why it's better

Generic runners test reflexes. PromptRunner tests **prompt quality**: the planner is deliberately blind beyond a small visible window, so vague prompts (`go`) fail while precise ones (`2 right, jump high`) survive.

| | PromptRunner | prompt-runner-one-prompt | prompt-runner (Gemini) | prompt-runner-game (SaaS) | pygame/static runners |
| --- | --- | --- | --- | --- | --- |
| Prompt-quality scoring | ✅ S/A/B/C per command & run | ❌ | ❌ | ❌ | ❌ |
| Context-limited planner | ✅ visible window only | ❌ | ❌ | ❌ | ❌ |
| Offline / zero-dependency | ✅ rule-based planner | ✅ | ❌ needs paid API | ❌ hosted | ✅ |
| Local playable game | ✅ | ✅ | ✅ | ❌ accounts/Cognito | ✅ |
| Seeded, reproducible runs | ✅ | ❌ | ❌ | ❌ | ❌ |
| Run history & replay | ✅ localStorage | ❌ | ❌ | ❌ | ❌ |
| Plugin-ready core | ✅ DOM-free TS | ❌ | ❌ | ❌ | ❌ |

## Features

- **Typed-prompt control** — natural-language commands (`3 right, jump high`) parsed into actions by a local planner
- **Context-limited AI** — the planner sees only the visible window (player position, nearby tokens/bugs/gaps), never the full track
- **Prompt-quality scoring** — each command graded on specificity, timing and action match; feeds a run score and an S/A/B/C prompt grade
- **Offline-first** — zero-dependency rule-based planner; optional LLM endpoint via fetch with graceful fallback
- **Endless procedural track** — seeded segments of ground, gaps, tokens, bugs and a goal
- **Run history & replay** — last N runs with prompts, grades and deaths, persisted in localStorage
- **Deterministic seeded levels** — runs are reproducible and comparable (`?seed=my-seed`)
- **Keyboard fallback** — arrows/WASD/Space, Enter to submit, R to restart
- **Plugin-ready core** — pure TypeScript engine with no DOM imports, wrapped by a thin browser shell

## Install and run

```bash
npm install
npm run dev      # start the dev server (Vite)
```

Open the printed local URL (usually http://localhost:5173).

```bash
npm run build    # typecheck + production build into dist/
npm test         # run the unit test suite (node:test)
npm run typecheck
```

## How to play

1. Press **Start** (or Enter) to begin a run.
2. Type a natural-language command into the prompt box and submit (Enter / Send).
   Examples: `3 right`, `jump`, `2 right, jump high`, `wait`.
3. The planner turns your prompt into actions using only the visible window — precise prompts compensate for the limited view.
4. Collect tokens, avoid bugs, jump gaps, reach the goal flag.
5. Each command is graded (specificity, timing, action match) and feeds the run score and a **prompt grade** (S/A/B/C).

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

## Becoming a plugin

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

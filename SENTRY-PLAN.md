# PromptRunner

> A browser endless runner where your typed prompt — not your reflexes — decides survival: a context-limited planner only sees a small window of the track, so precise, well-timed prompts ('3 right, jump high') beat vague ones, and every run is scored on prompt quality.

Task: PromptRunner: browser runner where prompt quality and context decide survival; better than generic runners by making prompts the mechanic #game #web _(idea from Jarvis)_

## Why it is better than what exists
- su3679204/prompt-runner-one-prompt (single-prompt demo, no real prompt-quality mechanic)
- program-person/prompt-runner (requires paid Gemini API, no offline mode, no quality scoring)
- guilleojeda/prompt-runner-game (hosted SaaS with accounts/Cognito, not a local playable game)
- wantakimax6/prompt-runner and mmanoj880/prompt-runner-by-amazonqcli (pygame/static, no prompt-quality feedback loop)

## Features
- Typed-prompt control: player types natural-language commands ('2 right, jump') that a local planner turns into actions
- Context-limited AI: the planner only sees a small visible window (player pos, nearby tokens, gaps) — it cannot see the full track, so good prompts must compensate
- Prompt-quality scoring: each command is graded (specificity, timing, action match) and feeds a run score and a 'prompt grade' (S/A/B/C)
- Offline-first: zero-dependency rule-based planner works with no API key; optional LLM endpoint can be plugged in
- Endless procedural track with tokens, bugs, gaps and a goal; keyboard fallback for accessibility
- Run history and replay: last N runs with their prompts, grades and deaths, viewable in-browser
- Deterministic seeded levels so runs are reproducible and comparable
- Plugin-ready core: pure TypeScript game engine with no DOM/UI imports, wrapped by a thin browser shell

## Stack
TypeScript + Vite, plain HTML5 canvas, zero runtime dependencies (rule-based planner); optional LLM via fetch to a local endpoint; node:test for unit tests

## Becoming a plugin
Core engine (src/core/) is DOM-free and framework-free: it exports a Game class with step(input) and state, so it can be wrapped as a browser extension, a VS Code webview, or an npm package; the browser shell (src/ui/) is a thin adapter.

## Steps
- [x] 1. Scaffold project: npm init, install typescript/vite/node:test, add tsconfig and vite config, add npm scripts (dev, build, test)
- [x] 2. Write core types and seeded RNG (src/core/types.ts, src/core/rng.ts) with unit tests for determinism
- [x] 3. Implement procedural track generator (src/core/track.ts): seeded segments of ground, gaps, tokens, bugs, goal; unit test that seeds reproduce identical tracks
- [x] 4. Implement player physics and collision (src/core/player.ts): walk/jump/gravity, token collect, bug hit, gap fall; unit test physics steps
- [x] 5. Implement rule-based planner (src/core/planner.ts): parses typed prompts into actions using only visible-window context; unit test parsing of '3 right, jump high' style commands
- [x] 6. Implement prompt-quality scorer (src/core/score.ts): grades specificity/timing/action-match per command and per run; unit test S/A/B/C grading
- [x] 7. Build Game class (src/core/game.ts): step loop, run state machine (menu/playing/dead/won), history of runs, seeded replay; unit test full run to win/lose
- [x] 8. Build browser shell (src/ui/): canvas renderer, prompt input box, HUD with score/grade, run history panel; wire to core via thin adapter
- [x] 9. Add optional LLM planner adapter (src/core/llm.ts): fetch to a local endpoint with graceful fallback to rule-based planner; unit test fallback path
- [x] 10. Add keyboard fallback and accessibility controls (arrows/WASD, Enter to submit prompt, R to restart); verify in browser
- [x] 11. Add run history persistence (localStorage) and replay view showing prompts, grades and deaths
- [x] 12. Write README: how to run locally (npm install && npm run dev), how to play, how to run tests, and how to turn the core into a plugin (npm package / browser extension)
- [ ] 13. Lengthen the track or slow the walk speed / tune difficulty so typical runs reach the goal (or collect more tokens)
- [ ] 14. Make keyboard controls work while the prompt input is focused (e.g., blur-on-move or handle arrows/WASD in the input handler)
- [ ] 15. Fix parsePrompt to handle repeated verbs in one segment ('right right jump') and 'jump high high'
- [ ] 16. Cache gradeRun/score per state access and render history only on change

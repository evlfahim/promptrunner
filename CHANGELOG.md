# Changelog

## 0.1.0

Initial release.

- Typed-prompt control: natural-language commands (`3 right, jump high`) parsed into actions by a local rule-based planner
- Context-limited planner: sees only the visible window (player position, nearby tokens/bugs/gaps)
- Prompt-quality scoring: per-command grading (specificity, timing, action match) and per-run score with S/A/B/C prompt grade
- Offline-first: zero-dependency rule-based planner; optional LLM endpoint via fetch with graceful fallback
- Endless procedural seeded track: ground, gaps, tokens, bugs, goal
- Run history & replay: last N runs with prompts, grades and deaths, persisted in localStorage
- Deterministic seeded levels (`?seed=...`) for reproducible, comparable runs
- Keyboard fallback: arrows/WASD/Space, Enter to submit, R to restart
- Plugin-ready core: DOM-free TypeScript engine (`src/core/`) wrapped by a thin browser shell (`src/ui/`)

// Game class: step loop, run state machine, history, seeded replay. DOM-free.

import { generateTrack } from './track.ts';
import { createPlayer, stepPhysics, jump, setWalk, DEFAULT_PHYSICS, type PhysicsConfig } from './player.ts';
import { parsePrompt, planFromWindow } from './planner.ts';
import { scoreCommand, gradeRun, toLogEntry } from './score.ts';
import type {
  Action, GameState, PromptLogEntry, RunRecord, Track, VisibleWindow, Grade,
} from './types.ts';
import { loadHistory, saveHistory, clearHistory, type StorageLike } from './persistence.ts';

export interface GameOptions {
  seed?: string;
  lookAhead?: number;
  physics?: PhysicsConfig;
  maxHistory?: number;
  storage?: StorageLike;
}

export class Game {
  private track: Track;
  private player = createPlayer(0, 0);
  private status: GameState['status'] = 'menu';
  private stepCount = 0;
  private tokensCollected = 0;
  private prompts: PromptLogEntry[] = [];
  private queue: Action[] = [];
  private history: RunRecord[] = [];
  private seed: string;
  private lookAhead: number;
  private physics: PhysicsConfig;
  private maxHistory: number;
  private storage?: StorageLike;
  private collectedIds = new Set<string>();
  private runId: string;
  private gradeCache: { prompts: PromptLogEntry[]; result: ReturnType<typeof gradeRun> } | null = null;

  constructor(opts: GameOptions = {}) {
    this.seed = opts.seed ?? 'prompt-runner';
    this.lookAhead = opts.lookAhead ?? 260;
    this.physics = opts.physics ?? DEFAULT_PHYSICS;
    this.maxHistory = opts.maxHistory ?? 20;
    this.storage = opts.storage;
    if (this.storage) this.history = loadHistory(this.storage, undefined, this.maxHistory);
    this.track = generateTrack(this.seed);
    this.player = createPlayer(40, this.track.groundY);
    this.runId = `${this.seed}-${Date.now()}`;
  }

  private runScore(): ReturnType<typeof gradeRun> {
    if (this.gradeCache && this.gradeCache.prompts === this.prompts) return this.gradeCache.result;
    const result = gradeRun(this.prompts);
    this.gradeCache = { prompts: this.prompts, result };
    return result;
  }

  get state(): GameState {
    const runScore = this.runScore();
    return {
      status: this.status,
      seed: this.seed,
      track: this.track,
      player: { ...this.player },
      step: this.stepCount,
      score: runScore.score,
      tokensCollected: this.tokensCollected,
      prompts: [...this.prompts],
      grade: runScore.grade,
    };
  }

  get historyList(): RunRecord[] {
    return [...this.history];
  }

  get currentTrack(): Track {
    return this.track;
  }

  /** Number of actions currently queued (for UI/tests). */
  get pendingActions(): number {
    return this.queue.length;
  }

  start(seed?: string): void {
    if (seed !== undefined) this.seed = seed;
    this.track = generateTrack(this.seed);
    this.player = createPlayer(40, this.track.groundY);
    this.status = 'playing';
    this.stepCount = 0;
    this.tokensCollected = 0;
    this.prompts = [];
    this.queue = [];
    this.collectedIds = new Set();
    this.gradeCache = null;
    this.runId = `${this.seed}-${Date.now()}`;
  }

  /** Replay a past run by seed (starts a fresh run with the same seed). */
  replay(seed: string): void {
    this.start(seed);
  }

  visibleWindow(): VisibleWindow {
    const lookEnd = this.player.x + this.lookAhead;
    return {
      playerX: this.player.x,
      playerY: this.player.y,
      lookAhead: this.lookAhead,
      entities: this.track.entities.filter(e => e.x > this.player.x - 20 && e.x < lookEnd),
      gaps: this.track.gaps.filter(g => g.x + g.width > this.player.x && g.x < lookEnd),
      goalX: this.track.goalX,
    };
  }

  /** Submit a typed prompt: parse, plan, score, enqueue actions. */
  submitPrompt(raw: string): PromptLogEntry | null {
    if (this.status !== 'playing') return null;
    const window = this.visibleWindow();
    const command = parsePrompt(raw);
    const planned = planFromWindow(window, command);
    const cs = scoreCommand(command, window, planned);
    const entry = toLogEntry(raw, this.stepCount, cs);
    this.prompts.push(entry);
    this.gradeCache = null;
    this.queue.push(...planned);
    return entry;
  }

  /** Advance the game one fixed timestep. */
  step(): void {
    if (this.status !== 'playing') return;
    this.stepCount++;

    // Consume one queued action per step. Jumps are held until an obstacle
    // is close enough that the jump will actually be useful.
    const action = this.queue[0];
    if (action && (action.type === 'jump' || action.type === 'high-jump')) {
      const window = this.visibleWindow();
      const near = window.gaps.some(g => g.x > this.player.x && g.x - this.player.x < 70)
        || window.entities.some(e => e.x > this.player.x && e.x - this.player.x < 70 && (e.kind === 'bug' || (e.kind === 'token' && e.y < this.player.y - 55)));
      if (!near) {
        setWalk(this.player, this.physics.walkSpeed);
      } else {
        this.queue.shift();
        jump(this.player, action.type === 'high-jump', this.physics);
        setWalk(this.player, this.physics.walkSpeed);
      }
    } else if (action) {
      this.queue.shift();
      if (action.type === 'right') {
        setWalk(this.player, this.physics.walkSpeed);
        if (action.count > 1) this.queue.unshift({ type: 'right', count: action.count - 1 });
      } else {
        setWalk(this.player, 0);
      }
    } else {
      // No action queued: keep walking so the run can progress
      setWalk(this.player, this.physics.walkSpeed);
    }

    const events = stepPhysics(this.player, this.track, this.physics);
    for (const ev of events) {
      if (ev.type === 'token-collected' && !this.collectedIds.has(ev.entity.id)) {
        this.collectedIds.add(ev.entity.id);
        this.tokensCollected++;
      } else if (ev.type === 'bug-hit') {
        this.finishRun('dead');
        return;
      } else if (ev.type === 'fell') {
        this.finishRun('dead');
        return;
      } else if (ev.type === 'goal') {
        this.finishRun('won');
        return;
      }
    }
  }

  private finishRun(status: 'dead' | 'won'): void {
    this.status = status;
    const runScore = this.runScore();
    const record: RunRecord = {
      id: this.runId,
      seed: this.seed,
      status,
      score: runScore.score,
      grade: runScore.grade,
      prompts: [...this.prompts],
      tokensCollected: this.tokensCollected,
      distance: Math.max(0, this.player.x - 40),
      steps: this.stepCount,
      createdAt: Date.now(),
    };
    this.history.unshift(record);
    if (this.history.length > this.maxHistory) this.history.length = this.maxHistory;
    if (this.storage) saveHistory(this.storage, this.history, undefined, this.maxHistory);
  }

  /** Restart the current run with the same seed. */
  restart(): void {
    this.start(this.seed);
  }

  /** Start a fresh run with a new random-ish seed. */
  newRun(seed?: string): void {
    this.start(seed ?? `run-${Date.now().toString(36)}`);
  }

  /** Clear persisted + in-memory history. */
  clearHistory(): void {
    this.history = [];
    if (this.storage) clearHistory(this.storage);
  }

  /** Keyboard fallback: enqueue a single action directly (no prompt parsing). */
  keyboardAction(type: 'right' | 'jump' | 'high-jump' | 'wait'): void {
    if (this.status !== 'playing') return;
    this.queue.push({ type, count: 1 });
  }
}

// Core types for PromptRunner. DOM-free, framework-free.

export interface Vec2 {
  x: number;
  y: number;
}

export type ActionType = 'right' | 'jump' | 'high-jump' | 'wait';

export interface Action {
  type: ActionType;
  /** Number of times the action repeats (e.g. '3 right'). Defaults to 1. */
  count: number;
}

export interface PromptCommand {
  raw: string;
  actions: Action[];
  /** 0..1 — how specific the prompt is (numbers, explicit verbs). */
  specificity: number;
}

export type TrackEntityKind = 'token' | 'bug' | 'goal';

export interface TrackEntity {
  id: string;
  kind: TrackEntityKind;
  x: number;
  y: number;
}

export interface Gap {
  x: number;
  width: number;
}

export interface Track {
  seed: string;
  length: number;
  groundY: number;
  gaps: Gap[];
  entities: TrackEntity[];
  goalX: number;
}

export interface PlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  onGround: boolean;
  facing: 1 | -1;
  alive: boolean;
}

export type RunStatus = 'menu' | 'playing' | 'dead' | 'won';

export interface RunRecord {
  id: string;
  seed: string;
  status: 'dead' | 'won';
  score: number;
  grade: Grade;
  prompts: PromptLogEntry[];
  tokensCollected: number;
  distance: number;
  steps: number;
  createdAt: number;
}

export interface PromptLogEntry {
  raw: string;
  score: number;
  grade: Grade;
  timing: number;
  specificity: number;
  actionMatch: number;
  atStep: number;
}

export type Grade = 'S' | 'A' | 'B' | 'C';

export interface VisibleWindow {
  playerX: number;
  playerY: number;
  lookAhead: number;
  entities: TrackEntity[];
  gaps: Gap[];
  goalX: number;
}

export interface GameState {
  status: RunStatus;
  seed: string;
  track: Track;
  player: PlayerState;
  step: number;
  score: number;
  tokensCollected: number;
  prompts: PromptLogEntry[];
  grade: Grade;
}

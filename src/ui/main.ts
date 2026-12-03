// Browser shell: thin adapter over the DOM-free core Game class.
import { Game } from '../core/game.ts';
import type { GameState, RunRecord, Track } from '../core/types.ts';
import './style.css';

const VIEW_W = 960;
const VIEW_H = 360;
const GROUND_SCREEN_Y = 260;
const WORLD_SCALE = 1;

const app = document.getElementById('app');
if (!app) throw new Error('#app missing');

app.innerHTML = `
  <a class="skip-link" href="#game-canvas">Skip to game</a>
  <header>
    <div>
      <h1>PROMPT RUNNER</h1>
      <div class="subtitle">Type the prompt. The planner sees only a window.</div>
    </div>
    <div class="subtitle" id="seed-label"></div>
  </header>
  <div class="layout">
    <div class="panel">
      <div class="canvas-wrap">
        <canvas id="game-canvas" width="${VIEW_W}" height="${VIEW_H}" role="img" aria-label="Game track: player, tokens, bugs, gaps and goal"></canvas>
        <div class="overlay" id="overlay"></div>
      </div>
      <div class="hud" id="hud"></div>
      <div class="prompt-row">
        <input id="prompt-input" type="text" autocomplete="off" spellcheck="false"
               placeholder="Type a prompt… e.g. '3 right, jump high'" aria-label="Prompt input" />
        <button id="submit-btn" aria-label="Send prompt">Send</button>
      </div>
      <div class="log" id="log" aria-label="Prompt log"></div>
      <div class="hint">Enter = submit · Arrows = move (blur input) · Shift+Space = high jump · WASD / Space = move when input not focused · R = restart · N = new run</div>
      <div class="sr-only" aria-live="polite" id="sr-status"></div>
    </div>
    <aside class="panel">
      <h2 style="font-size:0.9rem;margin:0 0 8px">RUN HISTORY</h2>
      <div class="history" id="history"></div>
      <div class="replay" id="replay"></div>
      <div style="display:flex;gap:8px;margin-top:10px">
        <button class="secondary" id="restart-btn" aria-label="Restart run">Restart</button>
        <button class="secondary" id="new-btn" aria-label="Start new run">New run</button>
      </div>
    </aside>
  </div>
`;

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const ctx = canvas.getContext('2d');
if (!ctx) throw new Error('no 2d context');
const overlay = document.getElementById('overlay') as HTMLDivElement;
const hud = document.getElementById('hud') as HTMLDivElement;
const logEl = document.getElementById('log') as HTMLDivElement;
const historyEl = document.getElementById('history') as HTMLDivElement;
const replayEl = document.getElementById('replay') as HTMLDivElement;
const input = document.getElementById('prompt-input') as HTMLInputElement;
const seedLabel = document.getElementById('seed-label') as HTMLDivElement;

const game = new Game({ seed: new URLSearchParams(location.search).get('seed') ?? undefined, storage: typeof localStorage !== 'undefined' ? localStorage : undefined });

// ---------- rendering ----------

function worldToScreenX(x: number, playerX: number): number {
  return (x - playerX) * WORLD_SCALE + 180;
}

function drawTrack(track: Track, playerX: number): void {
  const groundY = GROUND_SCREEN_Y;
  // ground segments
  const gaps = [...track.gaps].sort((a, b) => a.x - b.x);
  let cursor = 0;
  ctx!.fillStyle = '#1c2a1f';
  for (const g of gaps) {
    const sx = worldToScreenX(cursor, playerX);
    const ex = worldToScreenX(g.x, playerX);
    if (ex > 0 && sx < VIEW_W) ctx!.fillRect(sx, groundY, ex - sx, 14);
    cursor = g.x + g.width;
  }
  const sx = worldToScreenX(cursor, playerX);
  const ex = worldToScreenX(track.length, playerX);
  if (ex > 0 && sx < VIEW_W) ctx!.fillRect(sx, groundY, ex - sx, 14);

  // gap markers
  ctx!.fillStyle = '#f87171';
  for (const g of gaps) {
    const sx = worldToScreenX(g.x, playerX);
    const ex = worldToScreenX(g.x + g.width, playerX);
    if (ex > 0 && sx < VIEW_W) {
      ctx!.fillRect(sx, groundY + 14, ex - sx, 3);
    }
  }

  // entities
  for (const e of track.entities) {
    const sx = worldToScreenX(e.x, playerX);
    if (sx < -40 || sx > VIEW_W + 40) continue;
    if (e.kind === 'token') {
      const sy = groundY - (track.groundY - e.y) - 14;
      ctx!.beginPath();
      ctx!.arc(sx, sy, 8, 0, Math.PI * 2);
      ctx!.fillStyle = '#fbbf24';
      ctx!.fill();
      ctx!.strokeStyle = '#fde68a';
      ctx!.lineWidth = 2;
      ctx!.stroke();
    } else if (e.kind === 'bug') {
      const sy = groundY - 12;
      ctx!.fillStyle = '#f87171';
      ctx!.beginPath();
      ctx!.ellipse(sx, sy, 12, 9, 0, 0, Math.PI * 2);
      ctx!.fill();
      ctx!.fillStyle = '#7f1d1d';
      ctx!.beginPath(); ctx!.arc(sx - 4, sy - 4, 2, 0, Math.PI * 2); ctx!.arc(sx + 4, sy - 4, 2, 0, Math.PI * 2); ctx!.fill();
    } else if (e.kind === 'goal') {
      const sy = groundY;
      ctx!.strokeStyle = '#5eead4';
      ctx!.lineWidth = 3;
      ctx!.beginPath(); ctx!.moveTo(sx, sy); ctx!.lineTo(sx, sy - 70); ctx!.stroke();
      ctx!.fillStyle = '#5eead4';
      ctx!.beginPath(); ctx!.moveTo(sx, sy - 70); ctx!.lineTo(sx + 26, sy - 58); ctx!.lineTo(sx, sy - 46); ctx!.closePath(); ctx!.fill();
    }
  }
}

function drawPlayer(state: GameState): void {
  const sx = worldToScreenX(state.player.x, state.player.x);
  const sy = GROUND_SCREEN_Y - (state.track.groundY - state.player.y) - 18;
  ctx!.fillStyle = '#5eead4';
  ctx!.beginPath();
  ctx!.roundRect(sx - 10, sy - 14, 20, 28, 5);
  ctx!.fill();
  ctx!.fillStyle = '#06231f';
  ctx!.beginPath(); ctx!.arc(sx + 4, sy - 4, 2.5, 0, Math.PI * 2); ctx!.fill();
}

function render(state: GameState): void {
  ctx!.clearRect(0, 0, VIEW_W, VIEW_H);
  // sky
  const grad = ctx!.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, '#0a0e18');
  grad.addColorStop(1, '#131a2c');
  ctx!.fillStyle = grad;
  ctx!.fillRect(0, 0, VIEW_W, VIEW_H);

  drawTrack(state.track, state.player.x);
  drawPlayer(state);

  // visible-window hint
  const win = game.visibleWindow();
  const wx = worldToScreenX(win.playerX + win.lookAhead, state.player.x);
  ctx!.strokeStyle = 'rgba(94,234,212,0.25)';
  ctx!.setLineDash([4, 6]);
  ctx!.beginPath(); ctx!.moveTo(wx, 0); ctx!.lineTo(wx, VIEW_H); ctx!.stroke();
  ctx!.setLineDash([]);
}

// ---------- HUD / log / history ----------

function gradeClass(g: string): string {
  return `grade-${g}`;
}

function renderHud(state: GameState): void {
  hud.innerHTML = `
    <div class="stat">SCORE <b>${state.score.toFixed(2)}</b></div>
    <div class="stat">GRADE <b class="${gradeClass(state.grade)}">${state.grade}</b></div>
    <div class="stat">TOKENS <b>${state.tokensCollected}</b></div>
    <div class="stat">DIST <b>${Math.max(0, Math.round(state.player.x - 40))}px</b></div>
    <div class="stat">STEP <b>${state.step}</b></div>
    <div class="stat">STATUS <b>${state.status.toUpperCase()}</b></div>
  `;
  seedLabel.textContent = `seed: ${state.seed}`;
}

function renderLog(state: GameState): void {
  const entries = state.prompts.slice(-8).reverse();
  logEl.innerHTML = entries.length
    ? entries.map(e => `
        <div class="entry">
          <span>"${escapeHtml(e.raw)}"</span>
          <span class="${gradeClass(e.grade)}">${e.grade} · ${e.score.toFixed(2)}</span>
        </div>`).join('')
    : '<div class="hint">No prompts yet — type one above.</div>';
}

let selectedRunId: string | null = null;
let lastHistoryKey = '';
let lastReplayKey = '';

function historyKey(runs: RunRecord[]): string {
  return runs.map(r => `${r.id}:${r.status}:${r.score}:${r.grade}:${r.prompts.length}`).join('|');
}

function renderHistory(runs: RunRecord[]): void {
  const key = historyKey(runs);
  if (key === lastHistoryKey) return;
  lastHistoryKey = key;
  historyEl.innerHTML = runs.length
    ? runs.map(r => `
        <div class="run" data-id="${escapeHtml(r.id)}" role="button" tabindex="0" aria-label="Replay run ${escapeHtml(r.seed)}">
          <div class="top">
            <span class="${gradeClass(r.grade)}"><b>${r.grade}</b> ${r.score.toFixed(2)}</span>
            <span>${r.status === 'won' ? '🏆' : '💀'}</span>
          </div>
          <div class="meta">seed ${escapeHtml(r.seed)} · ${Math.round(r.distance)}px · ${r.tokensCollected} tokens · ${r.prompts.length} prompts</div>
        </div>`).join('')
    : '<div class="hint">No runs yet.</div>';
  historyEl.querySelectorAll<HTMLElement>('.run').forEach(el => {
    const id = el.dataset.id!;
    const pick = () => { selectedRunId = id; renderReplay(runs); };
    el.addEventListener('click', pick);
    el.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); pick(); } });
  });
  renderReplay(runs);
}

function renderReplay(runs: RunRecord[]): void {
  const r = runs.find(x => x.id === selectedRunId);
  const key = r ? `${r.id}:${r.prompts.length}:${r.status}` : 'none';
  if (key === lastReplayKey) return;
  lastReplayKey = key;
  if (!r) { replayEl.innerHTML = '<div class="hint">Select a run to view its prompts.</div>'; return; }
  const death = r.status === 'dead' ? 'died' : 'reached goal';
  replayEl.innerHTML = `
    <h3 style="font-size:0.8rem;margin:0 0 6px">REPLAY · ${escapeHtml(r.seed)}</h3>
    <div class="meta">${r.status === 'won' ? '🏆 won' : '💀 dead'} · ${death} · ${Math.round(r.distance)}px · ${r.steps} steps</div>
    <div class="replay-prompts">
      ${r.prompts.length ? r.prompts.map(p => `
        <div class="entry"><span>"${escapeHtml(p.raw)}"</span><span class="${gradeClass(p.grade)}">${p.grade} · ${p.score.toFixed(2)}</span></div>`).join('')
        : '<div class="hint">No prompts recorded.</div>'}
    </div>
    <button class="secondary" id="replay-btn" style="margin-top:8px">Replay this seed</button>`;
  document.getElementById('replay-btn')?.addEventListener('click', () => { game.replay(r.seed); });
}

function renderOverlay(state: GameState): void {
  if (state.status === 'menu') {
    overlay.style.display = 'flex';
    overlay.innerHTML = `<h2 style="margin:0">PROMPT RUNNER</h2>
      <p class="hint">Type prompts like "3 right, jump high" to survive.<br/>The planner only sees a small window — be specific.</p>
      <button id="start-btn">Start run</button>`;
    document.getElementById('start-btn')?.addEventListener('click', () => game.start());
  } else if (state.status === 'dead' || state.status === 'won') {
    overlay.style.display = 'flex';
    overlay.innerHTML = `<h2 style="margin:0;color:${state.status === 'won' ? '#4ade80' : '#f87171'}">${state.status === 'won' ? 'YOU WIN!' : 'RUN OVER'}</h2>
      <p class="hint">Grade ${state.grade} · score ${state.score.toFixed(2)} · ${state.tokensCollected} tokens</p>
      <button id="again-btn">Run again</button>`;
    document.getElementById('again-btn')?.addEventListener('click', () => game.restart());
  } else {
    overlay.style.display = 'none';
  }
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
}

// ---------- input ----------

function submit(): void {
  const raw = input.value;
  if (!raw.trim()) return;
  if (game.state.status === 'menu') game.start();
  game.submitPrompt(raw);
  input.value = '';
  input.focus();
}

document.getElementById('submit-btn')?.addEventListener('click', submit);
document.getElementById('restart-btn')?.addEventListener('click', () => game.restart());
document.getElementById('new-btn')?.addEventListener('click', () => game.newRun());

input.addEventListener('keydown', (ev) => {
  if (ev.key === 'Enter') { ev.preventDefault(); submit(); return; }
  // Movement keys while typing: blur the input and act, so arrows/WASD work
  // without stealing letters used in prompts (plain space still types a space).
  const k = ev.key;
  const isArrow = k === 'ArrowRight' || k === 'ArrowUp' || k === 'ArrowDown';
  const isHighJump = (k === ' ' || k === 'ArrowUp') && ev.shiftKey;
  if (isHighJump) {
    ev.preventDefault();
    input.blur();
    if (game.state.status === 'menu') game.start();
    game.keyboardAction('high-jump');
    return;
  }
  if (isArrow) {
    ev.preventDefault();
    input.blur();
    if (game.state.status === 'menu') game.start();
    if (k === 'ArrowRight') game.keyboardAction('right');
    else if (k === 'ArrowUp') game.keyboardAction('jump');
    else game.keyboardAction('wait');
    return;
  }
  if (k === 'Escape') { input.blur(); }
});

function keyboardFallback(ev: KeyboardEvent): boolean {
  const k = ev.key;
  if (k === 'ArrowRight' || k === 'd' || k === 'D') { game.keyboardAction('right'); return true; }
  if (k === 'ArrowUp' || k === 'w' || k === 'W' || k === ' ') { game.keyboardAction('jump'); return true; }
  if (k === 'ArrowDown' || k === 's' || k === 'S') { game.keyboardAction('wait'); return true; }
  if (k === 'Shift') return false;
  return false;
}

window.addEventListener('keydown', (ev) => {
  const inInput = document.activeElement === input;
  if (inInput) return;
  if (ev.key === 'r' || ev.key === 'R') { game.restart(); return; }
  if (ev.key === 'n' || ev.key === 'N') { game.newRun(); return; }
  if (ev.key === 'Enter') { input.focus(); return; }
  // high jump: Shift+Space or Shift+ArrowUp
  if ((ev.key === ' ' || ev.key === 'ArrowUp' || ev.key === 'w' || ev.key === 'W') && ev.shiftKey) {
    ev.preventDefault();
    if (game.state.status === 'menu') game.start();
    game.keyboardAction('high-jump');
    return;
  }
  if (keyboardFallback(ev)) {
    ev.preventDefault();
    if (game.state.status === 'menu') game.start();
  }
});

// Visually-hidden live region for screen readers
let lastSr = '';
function updateSrStatus(state: GameState): void {
  const el = document.getElementById('sr-status');
  if (!el) return;
  const msg = `${state.status}. Score ${state.score.toFixed(2)}, grade ${state.grade}, ${state.tokensCollected} tokens, distance ${Math.round(Math.max(0, state.player.x - 40))}px.`;
  if (msg !== lastSr) { el.textContent = msg; lastSr = msg; }
}

// ---------- main loop ----------

let last = performance.now();
let acc = 0;
const STEP = 1 / 60;

function frame(now: number): void {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  acc += dt;
  while (acc >= STEP) {
    game.step();
    acc -= STEP;
  }
  const state = game.state;
  render(state);
  renderHud(state);
  renderLog(state);
  renderHistory(game.historyList);
  renderOverlay(state);
  updateSrStatus(state);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

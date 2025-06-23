/**
 * Knapsack Vault — 0/1 Knapsack Dynamic Programming Heist Puzzle
 * Zero-dependency ES6 implementation with Canvas 60fps loop, 2D DP visualizer,
 * backtracking tracer, and Web Audio API synthesized sound effects.
 */
(() => {
  'use strict';

  // --- Configuration & Constants ---
  const DIFFICULTIES = {
    rookie: { label: 'Rookie', count: 5, capacity: 10 },
    master: { label: 'Master', count: 7, capacity: 15 },
    casino: { label: 'Grand', count: 9, capacity: 20 }
  };

  const SPEED_MS = {
    fast: 22,
    normal: 75,
    slow: 210
  };

  const ARTIFACT_CATALOG = [
    { name: 'Crimson Ruby', code: 'RBY', icon: 'gem', color: '#ef4444' },
    { name: 'Gold Bullion', code: 'GLD', icon: 'gold', color: '#fbbf24' },
    { name: 'Swiss Chrono', code: 'CHR', icon: 'watch', color: '#60a5fa' },
    { name: 'Bearer Bonds', code: 'BND', icon: 'bonds', color: '#34d399' },
    { name: 'Imperial Crown', code: 'CRN', icon: 'crown', color: '#f59e0b' },
    { name: 'Faberge Egg', code: 'EGG', icon: 'egg', color: '#c084fc' },
    { name: 'Cipher Ledger', code: 'LDG', icon: 'ledger', color: '#94a3b8' },
    { name: 'Platinum Bar', code: 'PLT', icon: 'gold', color: '#e2e8f0' },
    { name: 'Emerald Brooch', code: 'EMR', icon: 'gem', color: '#10b981' },
    { name: 'Sovereign Coin', code: 'CON', icon: 'coin', color: '#fcd34d' },
    { name: 'Vault Masterkey', code: 'KEY', icon: 'key', color: '#fb923c' },
    { name: 'Black Pearl', code: 'PRL', icon: 'coin', color: '#a78bfa' }
  ];

  // --- Web Audio API Synthesizer ---
  class VaultAudio {
    constructor() {
      this.ctx = null;
      this.muted = false;
    }

    ensureContext() {
      if (this.muted) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    playTone(freq, duration, type = 'sine', gainVal = 0.08, delay = 0) {
      const ctx = this.ensureContext();
      if (!ctx || this.muted) return;
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    playPack() {
      this.playTone(140, 0.11, 'triangle', 0.12, 0);
      this.playTone(520, 0.14, 'sine', 0.06, 0.04);
    }

    playUnpack() {
      this.playTone(260, 0.09, 'sine', 0.06, 0);
      this.playTone(180, 0.1, 'triangle', 0.05, 0.03);
    }

    playError() {
      this.playTone(115, 0.16, 'sawtooth', 0.08, 0);
      this.playTone(92, 0.18, 'sawtooth', 0.07, 0.08);
    }

    playDpCell(valueRatio = 0.5) {
      const freq = 320 + Math.min(1, Math.max(0, valueRatio)) * 420;
      this.playTone(freq, 0.055, 'sine', 0.035, 0);
    }

    playBacktrackStep() {
      this.playTone(660, 0.09, 'triangle', 0.06, 0);
    }

    playVictory() {
      [440, 554.37, 659.25, 880].forEach((f, idx) => {
        this.playTone(f, 0.28, 'triangle', 0.07, idx * 0.065);
      });
    }
  }

  // --- DOM References ---
  const dom = {
    canvas: document.getElementById('vault-canvas'),
    hudWeight: document.getElementById('hud-weight'),
    hudWeightBar: document.getElementById('hud-weight-bar'),
    hudValue: document.getElementById('hud-value'),
    hudItemsCount: document.getElementById('hud-items-count'),
    hudOptimal: document.getElementById('hud-optimal'),
    hudEfficiency: document.getElementById('hud-efficiency'),
    hudDpProgress: document.getElementById('hud-dp-progress'),
    hudComplexity: document.getElementById('hud-complexity'),
    statusDot: document.getElementById('vault-status-dot'),
    statusText: document.getElementById('vault-status-text'),
    manifestList: document.getElementById('manifest-list'),
    manifestSummary: document.getElementById('manifest-summary'),
    dpTable: document.getElementById('dp-table'),
    dpTableContainer: document.getElementById('dp-table-container'),
    dpStepExplain: document.getElementById('dp-step-explain'),
    backtrackStatus: document.getElementById('backtrack-status'),
    backtrackItems: document.getElementById('backtrack-items'),
    btnRunDp: document.getElementById('btn-run-dp'),
    btnStepDp: document.getElementById('btn-step-dp'),
    btnAutoSolve: document.getElementById('btn-auto-solve'),
    btnReset: document.getElementById('btn-reset'),
    btnNewHeist: document.getElementById('btn-new-heist'),
    btnMute: document.getElementById('btn-mute'),
    muteIcon: document.getElementById('mute-icon'),
    muteLabel: document.getElementById('mute-label'),
    btnHelp: document.getElementById('btn-help'),
    helpPanel: document.getElementById('how-to-play-panel'),
    dpSpeed: document.getElementById('dp-speed'),
    diffButtons: Array.from(document.querySelectorAll('[data-difficulty]'))
  };

  const ctx = dom.canvas.getContext('2d');
  const audio = new VaultAudio();

  // --- Game & Algorithm State ---
  const state = {
    difficulty: 'rookie',
    capacity: 10,
    artifacts: [],
    selectedIds: new Set(),
    focusedIndex: 0,

    // DP State
    dp: [],
    dpPhase: 'idle', // 'idle' | 'filling' | 'backtracking' | 'done'
    dpTimer: null,
    dpI: 1,
    dpW: 0,
    activeCell: null,
    candidateCells: [],
    backtrackI: 0,
    backtrackW: 0,
    backtrackPath: [],
    optimalIds: new Set(),
    optimalValue: null,

    // Canvas & Animation State
    width: 800,
    height: 410,
    dpr: 1,
    dialAngle: 0,
    targetDialAngle: 0,
    bagShake: 0,
    toastText: '',
    toastColor: '#dc2626',
    toastAlpha: 0,
    particles: [],
    drag: {
      active: false,
      artifactId: null,
      startX: 0,
      startY: 0,
      x: 0,
      y: 0,
      moved: false
    },
    hoveredArtifactId: null
  };

  // --- Puzzle Generation ---
  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function shuffle(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function generateHeist(diffKey) {
    const cfg = DIFFICULTIES[diffKey] || DIFFICULTIES.rookie;
    state.difficulty = diffKey;
    state.capacity = cfg.capacity;

    const pool = shuffle(ARTIFACT_CATALOG).slice(0, cfg.count);
    const maxWeight = Math.max(3, Math.floor(cfg.capacity * 0.58));

    state.artifacts = pool.map((tpl, idx) => {
      const weight = randInt(1, maxWeight);
      // Create varied value/weight ratios so greedy isn't always optimal
      const basePerKg = randInt(140, 340);
      const bonus = idx % 3 === 0 ? randInt(150, 420) : randInt(0, 140);
      const value = Math.round((weight * basePerKg + bonus) / 50) * 50;
      return {
        id: idx + 1,
        name: tpl.name,
        code: tpl.code,
        icon: tpl.icon,
        color: tpl.color,
        weight,
        value,
        x: 0,
        y: 0,
        w: 110,
        h: 90
      };
    });

    // Inject a classic 0/1 Knapsack trade-off item if count >= 5
    if (state.artifacts.length >= 5) {
      const heavyW = Math.max(3, Math.floor(cfg.capacity * 0.5));
      state.artifacts[0].weight = heavyW;
      state.artifacts[0].value = heavyW * 310;
    }

    resetAll(true);
  }

  // --- Reset & DP Initialization ---
  function stopDpTimer() {
    if (state.dpTimer) {
      clearTimeout(state.dpTimer);
      state.dpTimer = null;
    }
  }

  function initDpTable() {
    const n = state.artifacts.length;
    const wMax = state.capacity;
    state.dp = Array.from({ length: n + 1 }, (_, i) =>
      Array.from({ length: wMax + 1 }, () => (i === 0 ? 0 : null))
    );
    state.dpPhase = 'idle';
    state.dpI = 1;
    state.dpW = 0;
    state.activeCell = null;
    state.candidateCells = [];
    state.backtrackI = n;
    state.backtrackW = wMax;
    state.backtrackPath = [];
    state.optimalIds.clear();
    state.optimalValue = null;
  }

  function resetAll(keepArtifacts = true) {
    stopDpTimer();
    if (!keepArtifacts) {
      generateHeist(state.difficulty);
      return;
    }
    state.selectedIds.clear();
    state.focusedIndex = 0;
    initDpTable();
    layoutCanvasItems();
    renderDpTable();
    renderManifest();
    updateHud();
    updateBacktrackReadout();
    dom.dpStepExplain.textContent = 'Press "Run DP Optimal" or "Step DP" to compute table';
    setButtonsState();
  }

  // --- Bag Calculations ---
  function getBagStats() {
    let weight = 0;
    let value = 0;
    for (const art of state.artifacts) {
      if (state.selectedIds.has(art.id)) {
        weight += art.weight;
        value += art.value;
      }
    }
    return { weight, value, count: state.selectedIds.size };
  }

  function toggleArtifact(id) {
    const art = state.artifacts.find((a) => a.id === id);
    if (!art) return;

    if (state.selectedIds.has(id)) {
      state.selectedIds.delete(id);
      audio.playUnpack();
      showToast(`Removed ${art.name}`, '#9ca3af');
    } else {
      const { weight } = getBagStats();
      if (weight + art.weight > state.capacity) {
        audio.playError();
        state.bagShake = 1;
        showToast(`OVER CAPACITY! (${weight + art.weight}/${state.capacity} kg)`, '#dc2626');
        return;
      }
      state.selectedIds.add(id);
      audio.playPack();
      spawnParticles(state.width * 0.5, state.height * 0.78, '#fbbf24', 16);
      showToast(`Packed ${art.name} (+$${art.value})`, '#fbbf24');
    }

    const stats = getBagStats();
    state.targetDialAngle = (stats.weight / Math.max(1, state.capacity)) * Math.PI * 1.5;

    if (state.optimalValue !== null && stats.value === state.optimalValue) {
      audio.playVictory();
      spawnParticles(state.width * 0.5, state.height * 0.72, '#10b981', 26);
    }

    renderManifest();
    updateHud();
  }

  // --- 0/1 Knapsack DP Stepping & Execution ---
  function stepDpOnce() {
    const n = state.artifacts.length;
    const wMax = state.capacity;

    if (state.dpPhase === 'done') return false;

    if (state.dpPhase === 'idle') {
      state.dpPhase = 'filling';
      state.dpI = 1;
      state.dpW = 0;
    }

    if (state.dpPhase === 'filling') {
      const i = state.dpI;
      const w = state.dpW;
      const item = state.artifacts[i - 1];

      const excludeVal = state.dp[i - 1][w];
      const candidates = [[i - 1, w]];
      let bestVal = excludeVal;
      let explain = `dp[${i}][${w}] (${item.code}, ${item.weight}kg, $${item.value}): `;

      if (item.weight <= w) {
        const includeVal = state.dp[i - 1][w - item.weight] + item.value;
        candidates.push([i - 1, w - item.weight]);
        if (includeVal > excludeVal) {
          bestVal = includeVal;
          explain += `include $${includeVal} > exclude $${excludeVal}`;
        } else {
          explain += `exclude $${excludeVal} >= include $${includeVal}`;
        }
      } else {
        explain += `too heavy (${item.weight}kg > ${w}kg) -> $${excludeVal}`;
      }

      state.dp[i][w] = bestVal;
      state.activeCell = [i, w];
      state.candidateCells = candidates;
      dom.dpStepExplain.textContent = explain;

      const maxPossible = state.artifacts.reduce((s, a) => s + a.value, 0) || 1;
      audio.playDpCell(bestVal / maxPossible);
      state.targetDialAngle += 0.14;

      // Advance indices
      state.dpW += 1;
      if (state.dpW > wMax) {
        state.dpW = 0;
        state.dpI += 1;
      }

      if (state.dpI > n) {
        state.dpPhase = 'backtracking';
        state.backtrackI = n;
        state.backtrackW = wMax;
        state.activeCell = null;
        state.candidateCells = [];
        state.optimalValue = state.dp[n][wMax];
        dom.dpStepExplain.textContent = `Table complete! Max loot = $${state.optimalValue}. Backtracking optimal subset...`;
      }

      renderDpTable();
      updateHud();
      setButtonsState();
      return true;
    }

    if (state.dpPhase === 'backtracking') {
      const i = state.backtrackI;
      const w = state.backtrackW;

      if (i <= 0) {
        state.dpPhase = 'done';
        state.activeCell = null;
        state.candidateCells = [];
        audio.playVictory();
        spawnParticles(state.width * 0.5, state.height * 0.35, '#fbbf24', 28);
        dom.dpStepExplain.textContent = `Optimal subset found: $${state.optimalValue} using ${state.optimalIds.size} artifact(s).`;
        renderDpTable();
        renderManifest();
        updateHud();
        updateBacktrackReadout();
        setButtonsState();
        return false;
      }

      const current = state.dp[i][w];
      const above = state.dp[i - 1][w];
      const item = state.artifacts[i - 1];
      let picked = false;

      if (current !== above) {
        picked = true;
        state.optimalIds.add(item.id);
        state.backtrackPath.push({ i, w, picked: true, item });
        state.backtrackW = w - item.weight;
        dom.dpStepExplain.textContent = `Backtrack (${i},${w}): $${current} != $${above} -> PICK ${item.name}`;
      } else {
        state.backtrackPath.push({ i, w, picked: false, item });
        dom.dpStepExplain.textContent = `Backtrack (${i},${w}): $${current} == $${above} -> SKIP ${item.name}`;
      }

      state.backtrackI = i - 1;
      audio.playBacktrackStep();
      renderDpTable();
      updateBacktrackReadout();
      setButtonsState();
      return true;
    }

    return false;
  }

  function runDpAnimated() {
    if (state.dpPhase === 'done') {
      initDpTable();
      renderDpTable();
    }
    stopDpTimer();
    const delay = SPEED_MS[dom.dpSpeed.value] || SPEED_MS.normal;

    const tick = () => {
      const cont = stepDpOnce();
      if (cont) {
        state.dpTimer = setTimeout(tick, state.dpPhase === 'backtracking' ? Math.max(delay * 2, 110) : delay);
      } else {
        state.dpTimer = null;
        setButtonsState();
      }
    };
    tick();
  }

  function autoSolveBag() {
    stopDpTimer();
    // Compute full DP synchronously if not yet done
    if (state.dpPhase !== 'done') {
      const n = state.artifacts.length;
      const wMax = state.capacity;
      initDpTable();
      for (let i = 1; i <= n; i++) {
        const item = state.artifacts[i - 1];
        for (let w = 0; w <= wMax; w++) {
          const excl = state.dp[i - 1][w];
          const incl = item.weight <= w ? state.dp[i - 1][w - item.weight] + item.value : -1;
          state.dp[i][w] = Math.max(excl, incl);
        }
      }
      state.optimalValue = state.dp[n][wMax];
      let w = wMax;
      for (let i = n; i >= 1; i--) {
        const item = state.artifacts[i - 1];
        if (state.dp[i][w] !== state.dp[i - 1][w]) {
          state.optimalIds.add(item.id);
          state.backtrackPath.push({ i, w, picked: true, item });
          w -= item.weight;
        } else {
          state.backtrackPath.push({ i, w, picked: false, item });
        }
      }
      state.dpPhase = 'done';
      dom.dpStepExplain.textContent = `Auto-solved: Optimal loot $${state.optimalValue} packed into duffel!`;
    }

    state.selectedIds = new Set(state.optimalIds);
    const stats = getBagStats();
    state.targetDialAngle = (stats.weight / Math.max(1, state.capacity)) * Math.PI * 1.5;
    audio.playVictory();
    spawnParticles(state.width * 0.5, state.height * 0.72, '#10b981', 32);
    showToast(`Optimal Heist Packed: $${stats.value}`, '#10b981');

    renderDpTable();
    renderManifest();
    updateHud();
    updateBacktrackReadout();
    setButtonsState();
  }

  // --- UI Rendering (DOM) ---
  function renderDpTable() {
    const n = state.artifacts.length;
    const wMax = state.capacity;

    const pathMap = new Map();
    for (const step of state.backtrackPath) {
      pathMap.set(`${step.i},${step.w}`, step.picked);
    }

    let theadHtml = '<tr><th>Item \\ W</th>';
    for (let w = 0; w <= wMax; w++) {
      theadHtml += `<th>${w}</th>`;
    }
    theadHtml += '</tr>';
    dom.dpTable.tHead.innerHTML = theadHtml;

    let tbodyHtml = '';
    for (let i = 0; i <= n; i++) {
      const label = i === 0
        ? '0: &empty;'
        : `${i}: ${state.artifacts[i - 1].code} <span class="text-muted-noir">(${state.artifacts[i - 1].weight}k/$${state.artifacts[i - 1].value})</span>`;
      tbodyHtml += `<tr><th>${label}</th>`;

      for (let w = 0; w <= wMax; w++) {
        const val = state.dp[i] ? state.dp[i][w] : null;
        const classes = [];
        if (val !== null) classes.push('dp-cell-filled');

        if (state.activeCell && state.activeCell[0] === i && state.activeCell[1] === w) {
          classes.push('dp-cell-active');
        } else if (state.candidateCells.some(([ci, cw]) => ci === i && cw === w)) {
          classes.push('dp-cell-candidate');
        }

        const key = `${i},${w}`;
        if (pathMap.has(key)) {
          classes.push(pathMap.get(key) ? 'dp-cell-picked' : 'dp-cell-optimal');
        }

        const text = val === null ? '&middot;' : val;
        tbodyHtml += `<td class="${classes.join(' ')}">${text}</td>`;
      }
      tbodyHtml += '</tr>';
    }
    dom.dpTable.tBodies[0].innerHTML = tbodyHtml;
  }

  function renderManifest() {
    dom.manifestList.innerHTML = '';
    state.artifacts.forEach((art, idx) => {
      const packed = state.selectedIds.has(art.id);
      const isOpt = state.dpPhase === 'done' && state.optimalIds.has(art.id);
      const isFocused = state.focusedIndex === idx;

      const col = document.createElement('div');
      col.className = 'col-6 col-md-4';
      col.setAttribute('role', 'listitem');

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `manifest-item${packed ? ' packed' : ''}${isOpt ? ' dp-optimal' : ''}${isFocused ? ' focused-item' : ''}`;
      btn.innerHTML = `
        <span class="d-flex flex-column text-truncate">
          <span class="fw-semibold text-truncate"><span class="text-muted-noir">[${idx + 1}]</span> ${art.name}</span>
          <span class="text-muted-noir">${art.weight} kg &bull; <span class="text-brass">$${art.value}</span></span>
        </span>
        <span class="badge ${packed ? 'bg-warning text-dark' : 'bg-dark text-secondary'}">${packed ? 'IN' : 'OUT'}</span>
      `;
      btn.addEventListener('click', () => {
        state.focusedIndex = idx;
        toggleArtifact(art.id);
      });

      col.appendChild(btn);
      dom.manifestList.appendChild(col);
    });
  }

  function updateHud() {
    const { weight, value, count } = getBagStats();
    const pct = Math.min(100, Math.round((weight / Math.max(1, state.capacity)) * 100));

    dom.hudWeight.innerHTML = `${weight} / ${state.capacity} <span class="hud-unit">kg</span>`;
    dom.hudWeightBar.style.width = `${pct}%`;
    dom.hudWeightBar.classList.toggle('over-limit', pct >= 95);

    dom.hudValue.textContent = `$${value.toLocaleString()}`;
    dom.hudItemsCount.textContent = `${count} artifact${count === 1 ? '' : 's'} packed`;

    if (state.optimalValue !== null) {
      dom.hudOptimal.textContent = `$${state.optimalValue.toLocaleString()}`;
      const eff = state.optimalValue > 0 ? Math.round((value / state.optimalValue) * 100) : 100;
      if (value === state.optimalValue) {
        dom.hudEfficiency.innerHTML = '<span class="text-success fw-semibold">100% OPTIMAL HEIST!</span>';
      } else {
        dom.hudEfficiency.textContent = `${eff}% of optimal ($${state.optimalValue - value} left)`;
      }
    } else {
      dom.hudOptimal.innerHTML = '&mdash;';
      dom.hudEfficiency.textContent = 'Run DP to reveal';
    }

    const totalCells = state.artifacts.length * (state.capacity + 1);
    let filled = 0;
    for (let i = 1; i < state.dp.length; i++) {
      for (let w = 0; w < state.dp[i].length; w++) {
        if (state.dp[i][w] !== null) filled++;
      }
    }

    if (state.dpPhase === 'idle') {
      dom.hudDpProgress.textContent = 'IDLE';
      dom.statusDot.className = 'vault-status-dot';
      dom.statusText.textContent = 'VAULT UNLOCKED \u2014 PACK YOUR DUFFEL';
    } else if (state.dpPhase === 'filling') {
      dom.hudDpProgress.textContent = `${filled} / ${totalCells}`;
      dom.statusDot.className = 'vault-status-dot solving';
      dom.statusText.textContent = 'COMPUTING 0/1 KNAPSACK MATRIX...';
    } else if (state.dpPhase === 'backtracking') {
      dom.hudDpProgress.textContent = 'BACKTRACK';
      dom.statusDot.className = 'vault-status-dot solving';
      dom.statusText.textContent = 'TRACING OPTIMAL SUBSET...';
    } else {
      dom.hudDpProgress.textContent = 'SOLVED';
      dom.statusDot.className = 'vault-status-dot optimal';
      dom.statusText.textContent = `OPTIMAL TARGET: $${state.optimalValue.toLocaleString()}`;
    }

    dom.hudComplexity.textContent = `Time O(${state.artifacts.length}\u00b7${state.capacity}) \u2022 Space O(${state.artifacts.length}\u00b7${state.capacity})`;
    dom.manifestSummary.textContent = `Capacity: ${weight}/${state.capacity} kg`;
  }

  function updateBacktrackReadout() {
    if (state.dpPhase !== 'done' && state.backtrackPath.length === 0) {
      dom.backtrackStatus.textContent = 'Waiting for DP';
      dom.backtrackItems.innerHTML = '<span class="text-muted-noir">No optimal path traced yet.</span>';
      return;
    }

    const chosen = Array.from(state.optimalIds).map((id) => state.artifacts.find((a) => a.id === id)).filter(Boolean);
    const totalW = chosen.reduce((s, a) => s + a.weight, 0);
    dom.backtrackStatus.textContent = `${chosen.length} item(s) \u2022 ${totalW}/${state.capacity} kg`;

    if (chosen.length === 0) {
      dom.backtrackItems.innerHTML = '<span class="text-muted-noir">Optimal subset is empty (0 kg).</span>';
      return;
    }

    dom.backtrackItems.innerHTML = chosen
      .map((a) => `<span class="backtrack-chip">${a.code} (${a.weight}kg, $${a.value})</span>`)
      .join('');
  }

  function setButtonsState() {
    const running = state.dpTimer !== null;
    dom.btnRunDp.disabled = running;
    dom.btnStepDp.disabled = running || state.dpPhase === 'done';
  }

  // --- Canvas Layout, Drawing & 60fps Loop ---
  function resizeCanvas() {
    const rect = dom.canvas.getBoundingClientRect();
    state.dpr = Math.min(window.devicePixelRatio || 1, 2);
    state.width = Math.max(320, Math.floor(rect.width));
    state.height = Math.max(320, Math.floor(rect.height));
    dom.canvas.width = state.width * state.dpr;
    dom.canvas.height = state.height * state.dpr;
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
    layoutCanvasItems();
  }

  function layoutCanvasItems() {
    const n = state.artifacts.length;
    if (n === 0) return;

    const padX = 18;
    const topY = 44;
    const availW = state.width - padX * 2;
    const cols = n <= 5 ? n : Math.ceil(n / 2);
    const rows = Math.ceil(n / cols);
    const gap = 10;
    const cardW = Math.min(132, Math.floor((availW - gap * (cols - 1)) / cols));
    const cardH = rows === 1 ? 104 : 84;
    const totalRowW = cols * cardW + (cols - 1) * gap;
    const startX = (state.width - totalRowW) / 2;

    state.artifacts.forEach((art, idx) => {
      const r = Math.floor(idx / cols);
      const c = idx % cols;
      art.w = cardW;
      art.h = cardH;
      art.x = startX + c * (cardW + gap);
      art.y = topY + r * (cardH + 10);
    });
  }

  function drawArtifactIcon(art, cx, cy, size) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = art.color;
    ctx.fillStyle = art.color;
    ctx.lineWidth = 1.8;

    if (art.icon === 'gem') {
      ctx.beginPath();
      ctx.moveTo(0, -size * 0.55);
      ctx.lineTo(size * 0.5, -size * 0.1);
      ctx.lineTo(0, size * 0.58);
      ctx.lineTo(-size * 0.5, -size * 0.1);
      ctx.closePath();
      ctx.globalAlpha = 0.25;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.stroke();
    } else if (art.icon === 'gold') {
      ctx.beginPath();
      ctx.roundRect(-size * 0.55, -size * 0.28, size * 1.1, size * 0.56, 3);
      ctx.globalAlpha = 0.25;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.stroke();
    } else if (art.icon === 'crown') {
      ctx.beginPath();
      ctx.moveTo(-size * 0.5, size * 0.35);
      ctx.lineTo(-size * 0.5, -size * 0.25);
      ctx.lineTo(-size * 0.2, size * 0.05);
      ctx.lineTo(0, -size * 0.4);
      ctx.lineTo(size * 0.2, size * 0.05);
      ctx.lineTo(size * 0.5, -size * 0.25);
      ctx.lineTo(size * 0.5, size * 0.35);
      ctx.closePath();
      ctx.globalAlpha = 0.25;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.stroke();
    } else if (art.icon === 'watch' || art.icon === 'coin') {
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.45, 0, Math.PI * 2);
      ctx.globalAlpha = 0.22;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -size * 0.28);
      ctx.moveTo(0, 0);
      ctx.lineTo(size * 0.2, size * 0.1);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.roundRect(-size * 0.38, -size * 0.45, size * 0.76, size * 0.9, 4);
      ctx.globalAlpha = 0.22;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawVaultDial(x, y, r) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(state.dialAngle);

    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = '#14141b';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#d97706';
    ctx.stroke();

    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (r - 5), Math.sin(a) * (r - 5));
      ctx.lineTo(Math.cos(a) * (r - 1), Math.sin(a) * (r - 1));
      ctx.strokeStyle = i === 0 ? '#dc2626' : '#fbbf24';
      ctx.lineWidth = i === 0 ? 2.2 : 1.2;
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(0, 0, r * 0.35, 0, Math.PI * 2);
    ctx.fillStyle = '#dc2626';
    ctx.fill();
    ctx.restore();
  }

  function spawnParticles(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 1 + Math.random() * 3.4;
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 0.8,
        life: 1,
        color,
        size: 2 + Math.random() * 2.5
      });
    }
  }

  function showToast(text, color) {
    state.toastText = text;
    state.toastColor = color;
    state.toastAlpha = 1.4;
  }

  function getBagRect() {
    const bagW = Math.min(state.width - 40, 560);
    const bagH = 122;
    const shakeX = state.bagShake > 0.01 ? Math.sin(state.bagShake * 45) * 6 * state.bagShake : 0;
    return {
      x: (state.width - bagW) / 2 + shakeX,
      y: state.height - bagH - 14,
      w: bagW,
      h: bagH
    };
  }

  function drawScene() {
    const w = state.width;
    const h = state.height;

    // Background & subtle vault floor grid
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#0c0c10';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(217, 119, 6, 0.06)';
    ctx.lineWidth = 1;
    for (let gx = 0; gx < w; gx += 32) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, h);
      ctx.stroke();
    }
    for (let gy = 0; gy < h; gy += 32) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(w, gy);
      ctx.stroke();
    }

    // Header label inside canvas
    ctx.fillStyle = '#9ca3af';
    ctx.font = '600 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('VAULT PEDESTALS (CLICK OR DRAG TO BAG)', 18, 24);

    // Luxury Vault Dial accent
    drawVaultDial(w - 28, 22, 15);

    // Draw Artifact Pedestals
    state.artifacts.forEach((art, idx) => {
      const packed = state.selectedIds.has(art.id);
      const isOptimal = state.dpPhase === 'done' && state.optimalIds.has(art.id);
      const isHovered = state.hoveredArtifactId === art.id;
      const isFocused = state.focusedIndex === idx;
      const isDraggingThis = state.drag.active && state.drag.artifactId === art.id && state.drag.moved;

      ctx.save();
      if (isDraggingThis) ctx.globalAlpha = 0.25;

      // Card body
      ctx.beginPath();
      ctx.roundRect(art.x, art.y, art.w, art.h, 8);
      ctx.fillStyle = packed ? 'rgba(217, 119, 6, 0.14)' : '#16161d';
      ctx.fill();

      ctx.lineWidth = isOptimal || isHovered || isFocused ? 2 : 1;
      ctx.strokeStyle = isOptimal
        ? '#10b981'
        : packed
          ? '#fbbf24'
          : isFocused
            ? '#f87171'
            : isHovered
              ? '#d97706'
              : 'rgba(255,255,255,0.12)';
      ctx.stroke();

      // Icon
      drawArtifactIcon(art, art.x + art.w / 2, art.y + 28, 24);

      // Code & stats
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f3f4f6';
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.fillText(`[${idx + 1}] ${art.code}`, art.x + art.w / 2, art.y + art.h - 26);

      ctx.fillStyle = '#fbbf24';
      ctx.font = '600 11px "JetBrains Mono", monospace';
      ctx.fillText(`${art.weight}kg \u2022 $${art.value}`, art.x + art.w / 2, art.y + art.h - 10);

      if (packed) {
        ctx.fillStyle = '#fbbf24';
        ctx.font = '700 9px "JetBrains Mono", monospace';
        ctx.textAlign = 'right';
        ctx.fillText('IN BAG', art.x + art.w - 6, art.y + 13);
      }

      if (isOptimal) {
        ctx.fillStyle = '#34d399';
        ctx.font = '700 9px "JetBrains Mono", monospace';
        ctx.textAlign = 'left';
        ctx.fillText('OPT', art.x + 6, art.y + 13);
      }
      ctx.restore();
    });

    // Draw Duffel Bag Drop Zone
    const bag = getBagRect();
    const stats = getBagStats();
    const isDropHighlight = state.drag.active && state.drag.moved && state.drag.y > bag.y - 20;

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(bag.x, bag.y, bag.w, bag.h, 12);
    ctx.fillStyle = isDropHighlight ? 'rgba(217, 119, 6, 0.16)' : '#14141b';
    ctx.fill();
    ctx.lineWidth = isDropHighlight ? 2.5 : 1.6;
    ctx.strokeStyle = state.bagShake > 0.05 ? '#dc2626' : isDropHighlight ? '#fbbf24' : 'rgba(217, 119, 6, 0.45)';
    ctx.stroke();

    // Bag Header
    ctx.fillStyle = '#fbbf24';
    ctx.font = '700 12px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`DUFFEL BAG  [${stats.weight} / ${state.capacity} kg]`, bag.x + 14, bag.y + 22);

    ctx.fillStyle = '#e5e7eb';
    ctx.textAlign = 'right';
    ctx.fillText(`LOOT: $${stats.value.toLocaleString()}`, bag.x + bag.w - 14, bag.y + 22);

    // Packed Chips inside Bag
    const packedArts = state.artifacts.filter((a) => state.selectedIds.has(a.id));
    if (packedArts.length === 0) {
      ctx.fillStyle = '#6b7280';
      ctx.textAlign = 'center';
      ctx.font = '500 12px "JetBrains Mono", monospace';
      ctx.fillText('Drop or click artifacts above to pack your heist bag', bag.x + bag.w / 2, bag.y + 72);
    } else {
      let cx = bag.x + 14;
      let cy = bag.y + 38;
      const chipW = 86;
      const chipH = 30;
      for (const art of packedArts) {
        if (cx + chipW > bag.x + bag.w - 10) {
          cx = bag.x + 14;
          cy += chipH + 8;
        }
        ctx.beginPath();
        ctx.roundRect(cx, cy, chipW, chipH, 6);
        ctx.fillStyle = 'rgba(217, 119, 6, 0.2)';
        ctx.fill();
        ctx.strokeStyle = art.color;
        ctx.lineWidth = 1.2;
        ctx.stroke();

        ctx.fillStyle = '#f9fafb';
        ctx.font = '600 10px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`${art.code} ${art.weight}k`, cx + chipW / 2, cy + 13);
        ctx.fillStyle = '#fbbf24';
        ctx.fillText(`$${art.value}`, cx + chipW / 2, cy + 25);
        cx += chipW + 8;
      }
    }
    ctx.restore();

    // Draw Dragged Ghost Artifact
    if (state.drag.active && state.drag.moved && state.drag.artifactId) {
      const art = state.artifacts.find((a) => a.id === state.drag.artifactId);
      if (art) {
        ctx.save();
        ctx.translate(state.drag.x - art.w / 2, state.drag.y - art.h / 2);
        ctx.beginPath();
        ctx.roundRect(0, 0, art.w, art.h, 8);
        ctx.fillStyle = 'rgba(24, 24, 31, 0.94)';
        ctx.fill();
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2;
        ctx.stroke();
        drawArtifactIcon(art, art.w / 2, 28, 24);
        ctx.fillStyle = '#fbbf24';
        ctx.font = '700 11px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`${art.code} (${art.weight}kg)`, art.w / 2, art.h - 14);
        ctx.restore();
      }
    }

    // Particles
    for (const p of state.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Floating Toast
    if (state.toastAlpha > 0.02 && state.toastText) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, state.toastAlpha);
      ctx.font = '700 12px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = state.toastColor;
      ctx.fillText(state.toastText, w / 2, bag.y - 10);
      ctx.restore();
    }
  }

  function animationLoop() {
    // Smooth dial rotation & shake decay
    state.dialAngle += (state.targetDialAngle - state.dialAngle) * 0.14;
    if (state.bagShake > 0) state.bagShake = Math.max(0, state.bagShake - 0.05);
    if (state.toastAlpha > 0) state.toastAlpha = Math.max(0, state.toastAlpha - 0.018);

    // Update particles
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.08;
      p.life -= 0.028;
      if (p.life <= 0) state.particles.splice(i, 1);
    }

    drawScene();
    requestAnimationFrame(animationLoop);
  }

  // --- Pointer (Mouse & Touch) Interaction on Canvas ---
  function getCanvasCoords(e) {
    const rect = dom.canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    };
  }

  function hitTestArtifact(x, y) {
    return state.artifacts.find((a) => x >= a.x && x <= a.x + a.w && y >= a.y && y <= a.y + a.h) || null;
  }

  dom.canvas.addEventListener('pointerdown', (e) => {
    const pos = getCanvasCoords(e);
    const hit = hitTestArtifact(pos.x, pos.y);
    if (!hit) return;

    dom.canvas.setPointerCapture(e.pointerId);
    state.drag = {
      active: true,
      artifactId: hit.id,
      startX: pos.x,
      startY: pos.y,
      x: pos.x,
      y: pos.y,
      moved: false
    };
    state.focusedIndex = state.artifacts.findIndex((a) => a.id === hit.id);
    renderManifest();
  });

  dom.canvas.addEventListener('pointermove', (e) => {
    const pos = getCanvasCoords(e);
    if (state.drag.active) {
      state.drag.x = pos.x;
      state.drag.y = pos.y;
      const dist = Math.hypot(pos.x - state.drag.startX, pos.y - state.drag.startY);
      if (dist > 6) {
        state.drag.moved = true;
        dom.canvas.classList.add('dragging');
      }
      return;
    }

    const hit = hitTestArtifact(pos.x, pos.y);
    state.hoveredArtifactId = hit ? hit.id : null;
  });

  dom.canvas.addEventListener('pointerup', (e) => {
    if (!state.drag.active) return;
    const pos = getCanvasCoords(e);
    const id = state.drag.artifactId;
    const wasMoved = state.drag.moved;

    state.drag.active = false;
    state.drag.artifactId = null;
    state.drag.moved = false;
    dom.canvas.classList.remove('dragging');

    if (!wasMoved) {
      toggleArtifact(id);
    } else {
      const bag = getBagRect();
      const inBag = pos.y >= bag.y - 16;
      const currentlyPacked = state.selectedIds.has(id);
      if (inBag && !currentlyPacked) toggleArtifact(id);
      if (!inBag && currentlyPacked) toggleArtifact(id);
    }
  });

  // --- Controls & Keyboard Events ---
  dom.btnRunDp.addEventListener('click', runDpAnimated);
  dom.btnStepDp.addEventListener('click', () => {
    stopDpTimer();
    stepDpOnce();
  });
  dom.btnAutoSolve.addEventListener('click', autoSolveBag);
  dom.btnReset.addEventListener('click', () => resetAll(true));
  dom.btnNewHeist.addEventListener('click', () => generateHeist(state.difficulty));

  dom.diffButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      dom.diffButtons.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      generateHeist(btn.dataset.difficulty);
    });
  });

  dom.btnMute.addEventListener('click', () => {
    audio.muted = !audio.muted;
    dom.btnMute.setAttribute('aria-pressed', String(audio.muted));
    dom.muteIcon.textContent = audio.muted ? '\uD83D\uDD07' : '\uD83D\uDD0A';
    dom.muteLabel.textContent = audio.muted ? 'Muted' : 'Audio On';
  });

  dom.btnHelp.addEventListener('click', () => {
    const hidden = dom.helpPanel.classList.toggle('d-none');
    dom.btnHelp.setAttribute('aria-expanded', String(!hidden));
  });

  window.addEventListener('keydown', (e) => {
    if (e.target && ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;

    const key = e.key.toLowerCase();
    if (key >= '1' && key <= '9') {
      const idx = Number(key) - 1;
      if (state.artifacts[idx]) {
        state.focusedIndex = idx;
        toggleArtifact(state.artifacts[idx].id);
      }
      return;
    }

    if (e.key === 'ArrowRight') {
      state.focusedIndex = (state.focusedIndex + 1) % state.artifacts.length;
      renderManifest();
    } else if (e.key === 'ArrowLeft') {
      state.focusedIndex = (state.focusedIndex - 1 + state.artifacts.length) % state.artifacts.length;
      renderManifest();
    } else if ((e.key === ' ' || e.key === 'Enter') && document.activeElement === dom.canvas) {
      e.preventDefault();
      const art = state.artifacts[state.focusedIndex];
      if (art) toggleArtifact(art.id);
    } else if (key === 'd') {
      runDpAnimated();
    } else if (key === 's') {
      stopDpTimer();
      stepDpOnce();
    } else if (key === 'a') {
      autoSolveBag();
    } else if (key === 'r') {
      resetAll(true);
    } else if (key === 'n') {
      generateHeist(state.difficulty);
    } else if (key === 'm') {
      dom.btnMute.click();
    } else if (key === 'h') {
      dom.btnHelp.click();
    }
  });

  window.addEventListener('resize', resizeCanvas);

  // --- Boot ---
  resizeCanvas();
  generateHeist('rookie');
  requestAnimationFrame(animationLoop);
})();

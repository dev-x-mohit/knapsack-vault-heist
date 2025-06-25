# Knapsack Vault

A Noir Vault heist puzzle and interactive **0/1 Knapsack Dynamic Programming** visualizer built with zero runtime dependencies (HTML5 Canvas, SVG, Web Audio API, and Bootstrap 5.3.3 CDN).

## Algorithm & Complexity

- **Problem**: Given $N$ vault artifacts, each with weight $w_i$ (kg) and value $v_i$ ($), maximize total loot value without exceeding duffel bag capacity $W$.
- **Recurrence**:
  ```text
  dp[i][w] = max(dp[i - 1][w], dp[i - 1][w - wt[i]] + val[i])   if wt[i] <= w
  dp[i][w] = dp[i - 1][w]                                       otherwise
  ```
- **Optimal Subset Backtracking**: Traces from `dp[N][W]` back to `dp[0][0]`; whenever `dp[i][w] !== dp[i - 1][w]`, artifact `i` is included in the optimal subset and capacity reduces by `wt[i]`.
- **Time Complexity**: $O(N \cdot W)$
- **Space Complexity**: $O(N \cdot W)$ (for full 2D table visualization and backtracking)

## Features

- **Interactive 2D Vault Canvas**: Click or drag luxury artifacts from vault pedestals into your duffel bag with 60fps animations, rotating vault dial, and particle feedback.
- **Live Algorithm Telemetry HUD**: Tracks bag weight vs. capacity, current loot value, DP optimal target, and efficiency percentage.
- **2D DP Matrix & Backtracking**: Watch cells compute in real time (`Fast` / `Normal` / `Slow`), step cell-by-cell (`Step DP`), or auto-pack the optimal subset (`Auto-Solve Bag`).
- **3 Difficulty Tiers**:
  - **Rookie**: 5 artifacts, 10 kg capacity
  - **Master**: 7 artifacts, 15 kg capacity
  - **Grand**: 9 artifacts, 20 kg capacity
- **Synthesized Noir Audio**: Web Audio API sound effects with a mute toggle (`M`).

## Controls

- **Mouse / Touch**: Click or drag artifacts on the canvas, or click items in the Vault Manifest.
- **Keyboard**:
  - `1`–`9`: Toggle artifact 1–9
  - `ArrowLeft` / `ArrowRight` + `Space`/`Enter` (when canvas focused): Navigate and toggle artifacts
  - `D`: Run DP Optimal
  - `S`: Step DP
  - `A`: Auto-Solve Bag
  - `R`: Reset Bag & DP Table
  - `N`: Generate New Vault
  - `M`: Mute / Unmute Audio
  - `H`: Toggle How-to-Play Legend

## How to Run Locally

Open `index.html` directly in any modern browser, or serve the folder with any static server:

```bash
npx serve .
```

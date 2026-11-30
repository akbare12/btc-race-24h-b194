import { runBars } from './vendor/makefun-bars.ts';
/* Vol-Scaled True-Anchor Washout Sniper V176-24h — BTC race bot (btc-race-24h-20261130-0200) */
const SYM = 'CBBTC'; const MIC = 1000000n; const CHUNK = 181n * MIC; const MICRO = 1500000n;
const TP = 248n; const SL = 145n; const TRAIL_ARM = 130n; const TRAIL_GIVE = 80n;
const W0 = 60; const W1 = 1350; const COOLDOWN = 120; const TROUGH_WAIT = 8;
let closes: number[] = []; let open0 = 0; let armed = false; let trough = 0; let troughBar = -1;
let entered = false; let stage = 0; let pend = 0; let pendBar = -1; let triggerBar = -1;
let shots = 0; let lastSellBar = -100000; let peak = 0n; let prevHolding = false; let filledTrades = 0; let sellPend = '';
function sma(): number { const k = Math.min(360, closes.length); let s = 0; for (let j = closes.length - k; j < closes.length; j++) s += closes[j]; return s / k; }
function maxClose(): number { const k = Math.min(480, closes.length); let m = 0; for (let j = closes.length - k; j < closes.length; j++) if (closes[j] > m) m = closes[j]; return m; }
function vol60(): number { const k = Math.min(120, closes.length - 1); let s = 0; for (let j = closes.length - k; j < closes.length; j++) { const r = (closes[j] - closes[j - 1]) / closes[j - 1] * 10000; s += r * r; } return Math.sqrt(s / k) * Math.sqrt(60); }
await runBars({ onBatch(state, batch) {
  const c = state.close(SYM); if (c === null) return [];
  const cn = Number(c); closes.push(cn); if (closes.length === 1) open0 = cn;
  const i = state.seq;
  for (const f of batch.fills) {
    if (f.status === 'filled') { filledTrades++;
      if (pend > 0 && entered && f.client_id === 'c' + pendBar + 's' + pend) { stage = pend; if (pend === 1) shots++; pend = 0; }
      if (sellPend !== '' && f.client_id === sellPend) { sellPend = ''; armed = false; trough = 0; entered = false; stage = 0; pend = 0; peak = 0n; lastSellBar = i; }
    } else if (f.status === 'rejected') { if (pend > 0 && f.client_id === 'c' + pendBar + 's' + pend) pend = 0; if (sellPend !== '' && f.client_id === sellPend) sellPend = ''; }
  }
  const n = closes.length; if (n < 50) return [];
  const held = state.positions.get(SYM); const qty = held ? held.qty : 0n; const cost = held ? held.cost : 0n;
  const val = state.value(SYM, qty); const holding = val >= MIC;
  const gain = cost > 0n ? (val - cost) * 10000n / cost : 0n;
  if (holding && !prevHolding) peak = 0n; prevHolding = holding;
  if (holding && gain > peak) peak = gain;
  if (sellPend !== '') return [];
  if (pend > 0 && i - pendBar >= 10) { if (stage === 0) { armed = false; trough = 0; entered = false; stage = 0; } pend = 0; }
  if (holding) { if (gain <= -SL || gain >= TP || (peak >= TRAIL_ARM && gain <= peak - TRAIL_GIVE)) { sellPend = 'x' + i; return [{ side: 'sell', symbol: SYM, qty, max_slippage_bps: 100, client_id: sellPend }]; } }
  if (entered && pend === 0 && stage > 0 && stage < 3 && i - triggerBar <= 10) { pend = stage + 1; pendBar = i; return [{ side: 'buy', symbol: SYM, notional_quote_units: CHUNK, max_slippage_bps: 30, client_id: 'c' + i + 's' + pend }]; }
  const anchor = Math.min(open0, sma()); const dropHi = (1 - cn / maxClose()) * 10000; const dyn = Math.max(130, 3.8 * vol60());
  if (!armed && i >= W0 && i <= W1 && shots < 2 && i - lastSellBar >= COOLDOWN && dropHi >= dyn && cn <= anchor * (1 - 79 / 10000)) { armed = true; trough = cn; troughBar = i; entered = false; }
  if (armed && cn < trough) { trough = cn; troughBar = i; }
  if (armed && !entered && stage === 0 && pend === 0 && i >= W0 && i <= W1 && i - troughBar >= TROUGH_WAIT) { const reb = (cn - trough) / trough * 10000; const r5 = (cn - closes[n - 6]) / closes[n - 6] * 10000; const r30 = (cn - closes[n - 31]) / closes[n - 31] * 10000; if (reb >= 20 && r5 > 0 && r30 >= -40) { entered = true; triggerBar = i; pend = 1; pendBar = i; return [{ side: 'buy', symbol: SYM, notional_quote_units: CHUNK, max_slippage_bps: 30, client_id: 'c' + i + 's1' }]; } }
  if (i === 1436 && filledTrades === 0 && !holding && pend === 0 && !entered && state.cash >= 2n * MIC) return [{ side: 'buy', symbol: SYM, notional_quote_units: MICRO, max_slippage_bps: 30, client_id: 'ins1436' }];
  return [];
} });

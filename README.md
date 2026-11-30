# Vol-Scaled True-Anchor Washout Sniper V176-24h — BTC race bot (btc-race-24h-20261130-0200)

A 5-layer BTC race bot for the make.fun 24h bars-replay race. Long-only, one position, staged washout entries with latched arming.

## Architecture

- **L1 Vol-scaled dip** — vol60 is the RMS of the last 120 absolute returns times sqrt(60); dynamic dip threshold is max(130 bps, 3.8 x vol60); drop is measured from the 480-bar max close.
- **L2 True anchor + latch arming** — anchor is min(first open, SMA360); arming needs drop >= dynamic dip AND close <= anchor x (1 - 79 bps), inside bars 60-1350, max 2 shots, 120-bar cooldown after a sell. Once armed, the setup stays alive and the trough keeps tracking new lows until the trigger fires; the latch resets only on a sell fill (or a staging abandon).
- **L3 Trough trigger** — buy only when at least 8 bars passed since the trough, rebound >= +20 bps, 5-bar return > 0 and 30-bar return >= -40 bps.
- **L4 Staged entry/exit** — 3 stages of $181 per bar (one chunk per bar, fills matched by explicit client_id), buy slippage 30. Exits: hard stop at -145 bps, take-profit at +248 bps, trailing stop arms at peak gain +130 bps and exits on 80 bps giveback. Sell-all always uses the full held quantity; sub-$1 positions count as flat.
- **L5 Guardrail insurance** — at bar 1436, if zero trades filled and cash >= $2, a $1.50 micro-buy keeps the entry inside the race guardrails.

## Safety

- All money math is BigInt (`n` suffix on every literal compared with SDK values); peak gain is tracked as BigInt and reset on every flat-to-holding transition and on every sell fill.
- Staging runs without any `!holding` condition; the holding branch checks exits first and falls through to staging when no exit fires.
- A staging attempt is abandoned if stage 1 is still unfilled 10 bars after the trigger; the abandon also resets the latch so a stale trough cannot re-trigger.
- A rejected stage buy clears the pending slot so the next stage can retry inside the 10-bar window.

## Grade

- Net PnL: +$7.766488 USDC (grade-local rev1, driver process)
- Trades / win rate / max drawdown / rejected: 4 trades, win rate 100%, max drawdown 0.51%, 0 rejected; fees $0.437595 (net PnL at 2x fees +$7.326181)

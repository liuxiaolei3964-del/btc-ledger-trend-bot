# Strategy — BTC Ledger trend bot

## Idea
Trade ETH, SOL and RAY against BTC on 15-minute candles, only when a trend is
confirmed, and get out fast when it turns. The score is final BTC × (1 − worst
drawdown), so protecting the peak matters as much as growing it — and there is
no shorting here, so staying flat in BTC during downtrends is itself the
drawdown control. Every trade costs 0.3%, so the bot trades rarely and only on
high-conviction signals.

## Rules (per asset, independent)
- **Trend filter:** EMA(6) vs EMA(24) on closes (1.5h vs 6h).
- **Entry:** buy 30% of total holdings only when fast EMA is above slow EMA
  AND the 8-candle (2h) return is above +2.0% (momentum confirmation, cuts
  whipsaws). One position per asset at a time; at most 90% ever invested.
- **Exit (sell 100%):** fast EMA crosses back below slow EMA, OR the close
  falls 4% below the highest close since entry (trailing stop), OR a single
  candle closes more than 2% below its open (sharp reversal).
- **Cooldown:** after a sell, no re-buy of that asset for 8 candles (2h).
- **Warmup:** no trading until 32 candles of history, so the slow EMA is
  trustworthy.

## Why these numbers
Tuned on the practice window (2026-12-01–12-04, a downtrend in all three
assets): the naive one-candle momentum baseline scored 0.62 BTC and paid
0.23 BTC in fees over 440 trades. The first version of this bot scored
1.0309 BTC (final 1.0496, worst drawdown 1.78%, 14 filled trades) on the same
window. A per-trade replay then showed two fixable flaws: the +1.2%
momentum bar admitted three RAY whipsaws (all losers, −1.19%/−0.50%/−0.44%)
and the 2.5% trailing stop cut the best winner (RAY, 12-03) at +7.69% on a
normal pullback. Revised 2026-12-09 — momentum +1.2% → +2.0%, trail 2.5% →
4% — the bot scores 1.0392 BTC (final 1.0581, worst drawdown 1.78%, 6 filled
trades, ~0.0074 BTC fees): 2 closed trades (1 win, 1 breakeven) and 2 open
winners (RAY +9.76%, ETH +6.17%). The gain is all final BTC at the same
drawdown, not extra risk. Trail 3.5–6% all give the same result (the stop
stops binding) and momentum 2.0–2.2% is a plateau, so the parameters sit in
a flat good region, not on a sharp peak. Nothing is fitted to the final
window — it does not exist yet.

## Mechanics
- Reads NDJSON candle lines from stdin, answers each with exactly one JSON
  decision (`hold`, `buy`/`sell` with an integer pct 20–100) before the next
  line. Prices are compared as BigInt; EMA math uses Number.
- An order fills at the next candle's open, so a pending order is confirmed
  only when the next line for that asset arrives exactly one step later; a
  gap means the order was rejected and nothing changed.
- Fully deterministic: no randomness, no clock, no network, no model calls.
  Two runs on the same candles give identical decisions.

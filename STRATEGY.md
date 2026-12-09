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
  AND the 8-candle (2h) return is above +1.2% (momentum confirmation, cuts
  whipsaws). One position per asset at a time; at most 90% ever invested.
- **Exit (sell 100%):** fast EMA crosses back below slow EMA, OR the close
  falls 2.5% below the highest close since entry (trailing stop), OR a single
  candle closes more than 2% below its open (sharp reversal).
- **Cooldown:** after a sell, no re-buy of that asset for 8 candles (2h).
- **Warmup:** no trading until 32 candles of history, so the slow EMA is
  trustworthy.

## Why these numbers
Tuned on the practice window (2026-12-01–12-04, a downtrend in all three
assets): the naive one-candle momentum baseline scored 0.62 BTC and paid
0.23 BTC in fees over 440 trades; this bot scored 1.0309 BTC (final 1.0496,
worst drawdown 1.78%, 14 trades, 0.0168 BTC fees) on the same window. The
parameters sit in the middle of a flat good region (EMA 5–6 / 20–24,
momentum 1.0–1.5%, trail 2–3%, buy 20–30%), not on a sharp peak, so they are
not overfit to one window. Nothing is fitted to the final window — it does
not exist yet.

## Mechanics
- Reads NDJSON candle lines from stdin, answers each with exactly one JSON
  decision (`hold`, `buy`/`sell` with an integer pct 20–100) before the next
  line. Prices are compared as BigInt; EMA math uses Number.
- An order fills at the next candle's open, so a pending order is confirmed
  only when the next line for that asset arrives exactly one step later; a
  gap means the order was rejected and nothing changed.
- Fully deterministic: no randomness, no clock, no network, no model calls.
  Two runs on the same candles give identical decisions.

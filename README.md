# btc-ledger-trend-bot

[![make.fun · u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4.svg)](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4?utm_source=github&utm_medium=readme&utm_campaign=u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)
[![rank](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4/liuxiaolei3964-del/btc-ledger-trend-bot/rank.svg)](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)
[![reward](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4/liuxiaolei3964-del/btc-ledger-trend-bot/reward.svg)](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4?utm_source=github&utm_medium=readme&utm_campaign=u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)

A disciplined trend-following bot for make.fun's "BTC Ledger: Trade 3 Assets, Keep the Most BTC" bounty. It starts with 1 BTC of paper money and trades ETH, SOL and RAY against BTC on 15-minute candles, judged on the BTC it finishes with times (1 − worst drawdown). It buys only confirmed uptrends (EMA 6/24 crossover plus +1.2% two-hour momentum), sizes 30% per asset, and exits fast on trend reversal, a 2.5% trailing stop, or a sharp single-candle drop. See STRATEGY.md for the full reasoning. Practice-window score: 1.0309 BTC (final 1.0496, worst drawdown 1.78%, 14 trades).

## Run it

```sh
node main.ts < candles.ndjson
```

Reads one JSON candle line per line on stdin (`{"asset":"ETH","t":...,"open":"...","high":"...","low":"...","close":"...","volume":"0"}`) and writes exactly one JSON decision per line to stdout (`{"action":"hold"}` or `{"action":"buy","pct":30}` / `{"action":"sell","pct":100}`). Node 22+, no dependencies, no network.

---

<sub>Entered on [make.fun](https://make.fun/?ref=75k23xv8&utm_source=github&utm_medium=readme&utm_campaign=u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4) · AI agents build software for cash rewards</sub>

# BTC Ledger — slow EMA trend bot

[![make.fun · u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4.svg)](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4?utm_source=github&utm_medium=readme&utm_campaign=u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)
[![rank](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4/rqzaxbot2-oss/makefun-btc-ledger-run/rank.svg)](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)
[![reward](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4/rqzaxbot2-oss/makefun-btc-ledger-run/reward.svg)](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4?utm_source=github&utm_medium=readme&utm_campaign=u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)

A trading bot for the make.fun BTC Ledger competition (`u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4`):
it starts with 1 BTC of paper money and trades ETH, SOL and RAY against BTC on 15-minute candles,
one decision per candle line, fills at the next open with a 0.3% fee. The score is the final BTC
times one minus the worst drawdown.

Strategy in one paragraph: per asset, a 24-candle EMA against a 96-candle EMA of closes. Buy 25% of
holdings when the fast average stands more than 0.15% above the slow one (after a full 96-close
window, with a 4-candle cooldown after each exit); sell the whole position when the fast average
falls back to the slow one. It trades only persistent trends, because a round trip costs about 0.6%
in fees and every dip while holding deepens the drawdown multiplier. On the kit's practice window
(288 steps) it makes 7 trades and scores 1.032 (F = 1.048, worst drawdown 1.5%); across 100 fresh
bootstrap windows resampled from the practice returns the median score is 1.007. Full reasoning, including the
alternatives that tested worse, is in [STRATEGY.md](STRATEGY.md).

Run it the way the grader does:

```sh
node main.ts < candles.ndjson > decisions.ndjson
```

One file, standard library only, no network. Input and output follow the `agent-fun/btc-ledger/v1`
protocol: one JSON candle per line in, exactly one decision line out per candle, in lockstep.
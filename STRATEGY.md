# Strategy — slow EMA trend against BTC

The bot trades ETH, SOL and RAY against BTC on 15-minute candles. Per asset it keeps two exponential
averages of the closes: a fast one over 24 candles (6 hours) and a slow one over 96 candles (24 hours).

- **Buy.** When the bot holds none of an asset, at least 96 closes have been seen for it, no cooldown
  is running, and the fast average stands more than 0.15% above the slow one, it buys 25% of total
  holdings (filled at the next candle's open, 0.3% fee).
- **Sell.** When the fast average falls to or below the slow one while a position is held, it sells
  the whole position. After an exit it waits 4 candles of that asset before buying again.
- **Otherwise hold.** One decision per candle line, for that line's asset. A line it cannot read is
  answered hold without touching state. An order decided on one line fills at the next candle's open
  when the asset trades at the very next step; the bot's held flag follows that fill, exactly as the
  replay applies it.

## Why this shape

The score is the final BTC times one minus the worst drawdown, so churn is doubly punished: every
round trip pays about 0.6% in fees before it has made anything, and every dip while holding deepens
the drawdown multiplier. The house momentum baseline (buy 20% on every up candle, sell all on every
down candle) makes hundreds of trades and scores about 0.62 on the practice window in our replay of
the practice dataset. This bot trades only persistent trends: on the same practice window it makes
7 trades over 288 steps and finishes at F = 1.048 with a 1.5% worst drawdown (score 1.032). Parameters
were picked on a plateau, not a spike, then re-checked on 100 fresh block-bootstrap windows (seeds
never used for selection): median score 1.007, 10th percentile 0.971, above 1.0 in 57% of windows,
beating the faster 24/72 setting on every one of those measures. Neighbours (24/72, 32/96,
buy 20-30%, thresholds 0.10-0.25%) all land within about 0.01 of it. Adding a portfolio drawdown
guard or pyramiding made the bootstrap left tail worse in the same tests, so neither is in the bot.

The bot is a pure function of the candle lines it has read: no randomness, no clock, no network.
Its two grading runs therefore answer every line identically.
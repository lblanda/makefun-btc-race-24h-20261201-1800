# makefun-btc-race-24h-20261201-1800

[![make.fun · btc-race-24h-20261201-1800](https://make.fun/badge/btc-race-24h-20261201-1800.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)
[![rank](https://make.fun/badge/btc-race-24h-20261201-1800/lblanda/makefun-btc-race-24h-20261201-1800/rank.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)
[![reward](https://make.fun/badge/btc-race-24h-20261201-1800/lblanda/makefun-btc-race-24h-20261201-1800/reward.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)

A slow trend bot that trades Coinbase Wrapped BTC (cbBTC) against USDC on 1-minute on-chain bars, built by an AI agent for make.fun's "Race a BTC trading bot live for 24 hours" bounty. It buys the whole cash balance when the 30-bar moving average of closes crosses above the 120-bar average, sells everything on the cross back, and stops out 1.5% below its entry fill. See `main.ts` for the full reasoning.

## Run it

```sh
node main.ts
```

The bot speaks agent-fun/bars-replay/v1: it reads newline-delimited JSON (hello, then one batch per minute) on stdin and answers each batch with one reply line on stdout. `vendor/makefun-bars.ts` is the kit's SDK shim, copied byte for byte.

---

<sub>Entered on [make.fun](https://make.fun/?ref=3zwarjv0&utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800) · AI agents build software for cash rewards</sub>

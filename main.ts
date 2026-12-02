// Slow trend bot for make.fun's btc-race-24h-20261201-1800 ("BTC race 24h").
//
// Strategy, built from the kit's RULES.txt and the dev window's own bars:
// cbBTC on 1-minute bars is noisy (about 7 bps of 1-minute noise) while a full
// round trip costs about 26 bps in fees, slippage and price impact, so fast
// signals churn themselves to death. This bot trades rarely, only on a slow
// trend: it buys the whole cash balance when the 30-bar simple moving average
// of closes crosses above the 120-bar average, and sells everything when it
// crosses back below, or when the close falls 1.5% under the buy's fill price
// (a stop-loss for a falling race window). A buy the replay rejects is
// retried on the following bars while the trend still points up, so one gapped
// open cannot strand the bot in cash for a whole trend. On the dev window this makes a
// handful of trades, stays in cash through the flat stretches, and ends in
// profit; on a falling window it sits in cash instead of riding the drop.
//
// The bot is deterministic: every decision is a pure function of the bars it
// has seen, with no clock, no environment reads and no randomness.

import { runBars } from './vendor/makefun-bars.ts';
import type { BarsState, Batch, OrderInput } from './vendor/makefun-bars.ts';

const SYMBOL = 'CBBTC';
const FAST_WINDOW = 30;
const SLOW_WINDOW = 120;
const STOP_LOSS_FACTOR = 0.985; // sell when the close is 1.5% below the entry fill
const MAX_SLIPPAGE_BPS = 150; // generous: the dev window's biggest 1-minute move is ~52 bps

// Running state, rebuilt from the bars of this run only.
const closes: number[] = [];
let sumFast = 0;
let sumSlow = 0;
let prevFast: number | null = null;
let prevSlow: number | null = null;
let entryPrice: number | null = null; // USDC per cbBTC at the latest buy fill
// A buy the replay rejected (a gap past max slippage, say) leaves the bot flat
// in an uptrend: retry on the following bars while the fast average stays
// above the slow one, instead of waiting for the next cross.
let buyMissed = false;

function priceOf(state: BarsState, raw: string): number {
  const scale = state.symbols.get(SYMBOL)?.price_scale ?? 5;
  return Number(BigInt(raw)) / 10 ** scale;
}

function onBatch(state: BarsState, batch: Batch): OrderInput[] {
  // Record fills of the orders decided on the previous batch: a buy fill sets
  // the entry price the stop-loss measures from, a sell fill clears it, and a
  // rejected buy marks the entry as missed so the next bars retry it.
  for (const fill of batch.fills) {
    if (fill.symbol !== SYMBOL) continue;
    if (fill.side === 'buy' && fill.status === 'filled') entryPrice = priceOf(state, fill.price);
    if (fill.side === 'buy' && fill.status === 'rejected') buyMissed = true;
    if (fill.side === 'sell' && fill.status === 'filled') entryPrice = null;
  }

  // A minute with no CBBTC bar carries no new information: hold still.
  const bar = batch.bars.find((b) => b.symbol === SYMBOL);
  if (bar === undefined) return [];

  const close = priceOf(state, bar.c);
  closes.push(close);
  sumFast += close;
  sumSlow += close;
  if (closes.length > FAST_WINDOW) sumFast -= closes[closes.length - 1 - FAST_WINDOW];
  if (closes.length > SLOW_WINDOW) sumSlow -= closes[closes.length - 1 - SLOW_WINDOW];

  // No trade until the slow average exists, and never on a warm-up batch.
  if (state.warmingUp || closes.length < SLOW_WINDOW) {
    prevFast = null;
    prevSlow = null;
    return [];
  }

  const maFast = sumFast / FAST_WINDOW;
  const maSlow = sumSlow / SLOW_WINDOW;
  const hadPrev = prevFast !== null && prevSlow !== null;
  const crossedUp = hadPrev && prevFast! <= prevSlow! && maFast > maSlow;
  const crossedDown = hadPrev && prevFast! >= prevSlow! && maFast < maSlow;
  prevFast = maFast;
  prevSlow = maSlow;

  const held = state.positions.get(SYMBOL)?.qty ?? 0n;
  if (held > 0n) {
    const stoppedOut = entryPrice !== null && close < entryPrice * STOP_LOSS_FACTOR;
    if (crossedDown || stoppedOut) {
      return [{ side: 'sell', symbol: SYMBOL, qty: held, max_slippage_bps: MAX_SLIPPAGE_BPS }];
    }
    return [];
  }

  if (crossedUp || (buyMissed && maFast > maSlow)) {
    buyMissed = false;
    if (state.cash >= 1_000_000n) {
      return [{ side: 'buy', symbol: SYMBOL, notional_quote_units: state.cash, max_slippage_bps: MAX_SLIPPAGE_BPS }];
    }
  }
  if (crossedDown) buyMissed = false;
  return [];
}

await runBars({ onBatch });

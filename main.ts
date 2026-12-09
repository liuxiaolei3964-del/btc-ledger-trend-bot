// BTC Ledger bot — disciplined trend follower with drawdown control.
//
// Strategy (per asset, independent; ETH, SOL, RAY vs BTC on 15-minute candles):
//   - Trend filter: EMA(6) vs EMA(24) on closes (1.5h vs 6h). Only buy when the
//     fast EMA is above the slow EMA AND the 8-candle (2h) return is above +1.2%
//     (momentum confirmation, cuts whipsaws). One position per asset, 30% of total
//     holdings, so at most 90% is ever invested and a single bad trade cannot
//     sink the ledger.
//   - Exit fast: sell 100% when the fast EMA crosses back below the slow EMA,
//     OR the close falls 2.5% below the highest close since entry (trailing stop),
//     OR a single candle closes down more than 2% from its open (sharp reversal).
//   - Cooldown: after a sell, no re-buy of that asset for 8 candles (2h).
//   - Otherwise flat in BTC. No shorting exists in this market; staying in BTC
//     during downtrends is the drawdown control. Score = final BTC x (1 - worst
//     drawdown), so protecting the peak matters as much as growing it.
//   - Fee is 0.3% per trade, so the bot trades rarely and only on confirmed
//     trends; every trade must earn its fee back.
//
// Protocol (agent-fun/btc-ledger/v1): one JSON candle line in on stdin, exactly
// one JSON decision out before the next line. Prices are integer strings in
// pBTC; compared as BigInt, EMA math on Number (exact for these magnitudes).
// Deterministic: no randomness, no clock. An order decided on a line fills at
// the open of that asset's next candle, so a pending order is confirmed only
// when the next line arrives exactly one step later.

const STEP_MS = 15 * 60_000;
const EMA_FAST = 6;
const EMA_SLOW = 24;
const MOM_PERIOD = 8; // candles for the momentum check (2h)
const MOM_MIN = 0.012; // +1.2% over MOM_PERIOD to confirm an uptrend
const BUY_PCT = 30;
const SELL_PCT = 100;
const TRAIL_STOP = 0.025; // sell when close is 2.5% below the peak since entry
const TAKE_PROFIT = 0; // disabled: the trailing stop already protects profits
const SHARP_DROP = 0.02; // sell when a candle closes 2% below its open
const COOLDOWN_STEPS = 8; // no re-buy for 8 candles after a sell
const WARMUP = 32; // candles before the slow EMA is trusted
const HOLD = { action: 'hold' } as const;

interface AssetState {
  closes: number[]; // closes as Number (pBTC), most recent last
  emaFast: number | null;
  emaSlow: number | null;
  held: boolean;
  pending: { side: 'buy' | 'sell'; t: number } | null;
  peak: number; // highest close since the buy filled
  entryClose: number; // close of the candle on which the buy filled
  cooldownUntil: number; // ms timestamp; no buy before this
}

const views = new Map<string, AssetState>();

function getView(asset: string): AssetState {
  let v = views.get(asset);
  if (v === undefined) {
    v = { closes: [], emaFast: null, emaSlow: null, held: false, pending: null, peak: 0, entryClose: 0, cooldownUntil: 0 };
    views.set(asset, v);
  }
  return v;
}

const kFast = 2 / (EMA_FAST + 1);
const kSlow = 2 / (EMA_SLOW + 1);

function decide(line: string): object {
  let c: { asset?: unknown; t?: unknown; open?: unknown; close?: unknown };
  try {
    c = JSON.parse(line);
  } catch {
    return HOLD;
  }
  if (c === null || typeof c !== 'object') return HOLD;
  const { asset, t, open, close } = c;
  if (
    typeof asset !== 'string' ||
    !Number.isSafeInteger(t) ||
    typeof open !== 'string' ||
    typeof close !== 'string' ||
    !/^[0-9]{1,20}$/.test(open) ||
    !/^[0-9]{1,20}$/.test(close)
  ) {
    return HOLD;
  }
  const ts = t as number;
  const o = Number(BigInt(open as string));
  const k = Number(BigInt(close as string));
  if (!(o > 0) || !(k > 0)) return HOLD;

  const v = getView(asset as string);

  // Confirm the order decided on this asset's previous line: it filled at the
  // open of this candle only when this line is exactly one step later.
  if (v.pending !== null) {
    if (ts === v.pending.t + STEP_MS) {
      if (v.pending.side === 'buy') {
        v.held = true;
        v.peak = k;
      } else {
        v.held = false;
        v.cooldownUntil = ts + COOLDOWN_STEPS * STEP_MS;
      }
    }
    v.pending = null;
  }

  // Update price history and EMAs.
  v.closes.push(k);
  if (v.closes.length > 64) v.closes.splice(0, v.closes.length - 64);
  v.emaFast = v.emaFast === null ? k : k * kFast + v.emaFast * (1 - kFast);
  v.emaSlow = v.emaSlow === null ? k : k * kSlow + v.emaSlow * (1 - kSlow);
  if (v.held && k > v.peak) v.peak = k;

  if (v.closes.length < WARMUP || v.emaFast === null || v.emaSlow === null) return HOLD;

  if (v.held) {
    const trendDown = v.emaFast < v.emaSlow;
    const trailHit = k < v.peak * (1 - TRAIL_STOP);
    const sharpDrop = k < o * (1 - SHARP_DROP);
    const takeProfit = TAKE_PROFIT > 0 && v.entryClose > 0 && k > v.entryClose * (1 + TAKE_PROFIT);
    if (trendDown || trailHit || sharpDrop || takeProfit) {
      v.pending = { side: 'sell', t: ts };
      return { action: 'sell', pct: SELL_PCT };
    }
    return HOLD;
  }

  // Flat: only buy a confirmed uptrend, after any cooldown.
  if (ts < v.cooldownUntil) return HOLD;
  if (v.closes.length <= MOM_PERIOD) return HOLD;
  const momBase = v.closes[v.closes.length - 1 - MOM_PERIOD];
  const momentum = momBase > 0 ? k / momBase - 1 : 0;
  if (v.emaFast > v.emaSlow && momentum > MOM_MIN) {
    v.pending = { side: 'buy', t: ts };
    return { action: 'buy', pct: BUY_PCT };
  }
  return HOLD;
}

async function* stdinLines(): AsyncGenerator<string> {
  let rest: Buffer = Buffer.alloc(0);
  for await (const chunk of process.stdin as AsyncIterable<Buffer>) {
    rest = rest.length === 0 ? chunk : Buffer.concat([rest, chunk]);
    for (let nl = rest.indexOf(0x0a); nl !== -1; nl = rest.indexOf(0x0a)) {
      yield rest.subarray(0, nl).toString('utf8');
      rest = rest.subarray(nl + 1);
    }
  }
  if (rest.length > 0) yield rest.toString('utf8');
}

for await (const line of stdinLines()) {
  if (!process.stdout.write(`${JSON.stringify(decide(line))}\n`)) {
    await new Promise<void>((resolve) => process.stdout.once('drain', resolve));
  }
}

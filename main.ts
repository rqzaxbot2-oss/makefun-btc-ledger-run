// BTC Ledger entry: slow trend following against BTC, sized for the score F x (1 - worst drawdown).
// Each asset gets two exponential averages of its closes (24 and 72 candles). When the fast average is
// above the slow one by more than THR and the bot holds none of the asset, it buys BUY_PCT percent of
// total holdings; when the fast average falls to the slow one it sells the whole position. After an
// exit it waits COOL candles before buying again. Decisions fill at the next candle's open (0.3% fee),
// so the bot only trades persistent trends: a round trip costs about 0.6% before it has made anything.
//
// The protocol (agent-fun/btc-ledger/v1), one JSON object per line each way, nothing else on either
// stream: one closed 15-minute candle per line in, exactly one decision per line out, in lockstep,
// stdin closes after the last answer. Any answer that is not a well-formed decision counts as a hold.
//
// Laid out like an entrant's repository: the grader runs node /bot/main.ts with this directory mounted
// at /bot. One file, no imports, erasable TypeScript (Node 22 runs it as it is). Lines are split on
// "\n" alone; every line read is answered, an unreadable one with a hold. The bot is a pure function
// of the lines it has read, so its two grading runs answer every line the same.

const STEP_MS = 15 * 60_000;
const FAST = 24;
const SLOW = 72;
const BUY_PCT = 30;
const THR = 0.0015;
const COOL = 4;
const HOLD = '{"action":"hold"}\n';

/** One asset's view: whether it holds some, the order its last line decided and when, and the trend state. */
interface AssetView {
  held: boolean;
  pendingSide: 'buy' | 'sell' | null;
  pendingT: number;
  closes: number;
  emaFast: number | null;
  emaSlow: number | null;
  cool: number;
}

const views = new Map<string, AssetView>();

/**
 * Every line of stdin, split on "\n" alone and decoded as UTF-8: a "\r" stays inside its line (the
 * replay never sends one), an empty line is a line, and a last line with no newline is yielded too.
 * Each is answered before the next is read on.
 */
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

/**
 * The decision for one candle line. An order decided on the previous line of this asset fills at this
 * candle's open only when this is the very next step; the held flag follows that fill. Then the two
 * averages absorb this close: sell everything held when the fast average reaches the slow one, buy
 * BUY_PCT when it stands more than THR above it after a full slow window of closes and no cooldown.
 * A line it cannot read is answered hold without touching any state.
 */
function decide(line: string): string {
  let c: { asset?: unknown; t?: unknown; open?: unknown; close?: unknown };
  try {
    c = JSON.parse(line);
  } catch {
    return HOLD;
  }
  if (c === null || typeof c !== 'object') return HOLD;
  const { asset, t, open, close } = c;
  if (typeof asset !== 'string' || !Number.isSafeInteger(t) || typeof open !== 'string' || typeof close !== 'string' || !/^[0-9]{1,20}$/.test(open) || !/^[0-9]{1,20}$/.test(close)) return HOLD;

  let v = views.get(asset);
  if (v === undefined) {
    views.set(asset, (v = { held: false, pendingSide: null, pendingT: 0, closes: 0, emaFast: null, emaSlow: null, cool: 0 }));
  }
  if (v.pendingSide !== null && t === v.pendingT + STEP_MS) v.held = v.pendingSide === 'buy';
  v.pendingSide = null;

  const price = Number(close);
  v.closes += 1;
  const kFast = 2 / (FAST + 1);
  const kSlow = 2 / (SLOW + 1);
  v.emaFast = v.emaFast === null ? price : price * kFast + v.emaFast * (1 - kFast);
  v.emaSlow = v.emaSlow === null ? price : price * kSlow + v.emaSlow * (1 - kSlow);
  if (v.cool > 0) v.cool -= 1;

  const spread = (v.emaFast - v.emaSlow) / v.emaSlow;
  if (v.held && spread < 0) {
    v.pendingSide = 'sell';
    v.pendingT = t as number;
    v.held = false;
    v.cool = COOL;
    return '{"action":"sell","pct":100}\n';
  }
  if (!v.held && v.cool === 0 && v.closes >= SLOW && spread > THR) {
    v.pendingSide = 'buy';
    v.pendingT = t as number;
    return '{"action":"buy","pct":' + BUY_PCT + '}\n';
  }
  return HOLD;
}

for await (const line of stdinLines()) {
  if (!process.stdout.write(decide(line))) await new Promise<void>((resolve) => process.stdout.once('drain', resolve));
}
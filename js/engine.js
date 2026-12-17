/* All rates are decimals. Prices refer to one unit of the long instrument. */
'use strict';
const Engine = (() => {
  const { max, min, log, sqrt, exp, abs, PI } = Math;
  const base = {
    product: 'vanilla',
    side: 1,
    american: false,
    spot: 100,
    strike: 105,
    rate: 0.01,
    yield: 0,
    vol: 0.2,
    time: 0.25,
    steps: 100,
    manual: false,
    up: 1.1,
    down: 0.9,
    paths: 20000,
    dates: 64,
    seed: 42,
    paired: true,
    width: 10,
    barrier: 120,
    knock: 'up-out',
    position: 1,
    contracts: 1,
    multiplier: 100,
    premium: null,
  };
  const exotic = (p) => ['asian', 'barrier', 'lookback'].includes(p.product);
  const isPositive = (x) => Number.isFinite(x) && x > 0;
  function checkedResult(result) {
    if (Object.values(result).some((x) => x !== null && !Number.isFinite(x)))
      throw Error('Non-finite result. Check the input range.');
    return result;
  }
  function checkDynamics(p, manual = false) {
    if (!isPositive(p.time) || !Number.isFinite(p.rate) || !Number.isFinite(p.yield))
      throw Error('Use positive finite maturity and finite rates and dividend yield.');
    if (manual) {
      if (!isPositive(p.up) || !isPositive(p.down)) throw Error('Use positive finite tree factors.');
    } else if (!isPositive(p.vol)) throw Error('Use positive finite volatility.');
  }
  function checkLeg(spot, side, strike) {
    if (!isPositive(spot) || !isPositive(strike) || (side !== 1 && side !== -1))
      throw Error('Use positive finite spot and strike and a call (+1) or put (−1).');
  }
  function legs({ product, side: s, strike: k, width: w }) {
    switch (product) {
      case 'straddle':
        return [
          [1, k, 1],
          [-1, k, 1],
        ];
      case 'strangle':
        return [
          [-1, k - w, 1],
          [1, k + w, 1],
        ];
      case 'vertical':
        return [
          [s, k, 1],
          [s, k + s * w, -1],
        ];
      case 'butterfly':
        return [
          [s, k - w, 1],
          [s, k, -2],
          [s, k + w, 1],
        ];
      default:
        return [[s, k, 1]];
    }
  }
  function checkedLegs(p) {
    if (['vertical', 'strangle', 'butterfly'].includes(p.product) && !isPositive(p.width))
      throw Error('Use positive finite strike spacing.');
    const result = legs(p);
    for (const [s, k] of result) checkLeg(p.spot, s, k);
    return result;
  }
  function payoff(L, x) {
    let out = 0;
    for (const [s, k, n] of L) out += n * max(s * (x - k), 0);
    return out;
  }
  // Normal tail, rational approximation with a continued fraction in the far tail.
  function N(x) {
    const a = abs(x);
    if (a > 37) return x > 0 ? 1 : 0;
    let z = exp((-a * a) / 2);
    if (a < 7.07106781186547) {
      const top = [
        0.0352624965998911, 0.700383064443688, 6.37396220353165, 33.912866078383, 112.079291497871,
        221.213596169931, 220.206867912376,
      ];
      const bottom = [
        0.0883883476483184, 1.75566716318264, 16.064177579207, 86.7807322029461, 296.564248779674,
        637.333633378831, 793.826512519948, 440.413735824752,
      ];
      const poly = (c) => c.reduce((v, t) => v * a + t, 0);
      z *= poly(top) / poly(bottom);
    } else z /= sqrt(2 * PI) * (a + 1 / (a + 2 / (a + 3 / (a + 4 / (a + 0.65)))));
    return x > 0 ? 1 - z : z;
  }
  function bsLeg(p, s, k) {
    checkDynamics(p);
    checkLeg(p.spot, s, k);
    const { spot: S, vol: v, time: t, rate: r, yield: q } = p;
    const D = exp(-q * t),
      B = exp(-r * t),
      z = v * sqrt(t);
    const d1 = (log(S / k) + (r - q + (v * v) / 2) * t) / z,
      d2 = d1 - z;
    const density = exp((-d1 * d1) / 2) / sqrt(2 * PI),
      a = N(s * d1),
      b = N(s * d2);
    return checkedResult({
      d1,
      d2,
      itm: b,
      price: s * (S * D * a - k * B * b),
      delta: s * D * a,
      gamma: (D * density) / (S * z),
      vega: (S * D * density * sqrt(t)) / 100,
      theta: ((-S * D * density * v) / (2 * sqrt(t)) + s * q * S * D * a - s * r * k * B * b) / 365,
      rho: (s * k * t * B * b) / 100,
    });
  }
  function bs(p) {
    if (p.american || exotic(p)) throw Error('Black–Scholes needs a European terminal payoff.');
    const result = { price: 0, delta: 0, gamma: 0, theta: 0, vega: 0, rho: 0 };
    const parts = checkedLegs(p).map(([s, k, n]) => {
      const item = bsLeg(p, s, k);
      for (const key in result) result[key] += n * item[key];
      return { s, k, n, ...item };
    });
    return { ...checkedResult(result), parts };
  }
  function iv(p, price) {
    if (p.product !== 'vanilla' || p.american || !Number.isFinite(price)) return null;
    let lo = 1e-8,
      hi = 10;
    const f = (vol) => bs({ ...p, vol }).price;
    if (price <= f(lo) + 1e-10 || price >= f(hi) - 1e-10) return null;
    for (let j = 0; j < 72; j++) {
      const mid = (lo + hi) / 2;
      if (f(mid) > price) hi = mid;
      else lo = mid;
    }
    return (lo + hi) / 2;
  }
  function lattice(p, n = p.steps) {
    checkDynamics(p, p.manual);
    if (!Number.isSafeInteger(n) || n < 1) throw Error('Use a positive integer tree step count.');
    const dt = p.time / n,
      u = p.manual ? p.up : exp(p.vol * sqrt(dt)),
      d = p.manual ? p.down : 1 / u;
    const growth = exp((p.rate - p.yield) * dt),
      prob = (growth - d) / (u - d);
    if (!(d > 0 && d < growth && growth < u))
      throw Error(
        'No-arbitrage requires d < exp((r − q) Δt) < u. Adjust factors or increase steps.',
      );
    if (n * max(abs(log(u)), abs(log(d))) > 600)
      throw Error('Tree factors are too extreme for this step count.');
    return checkedResult({ n, u, d, dt, prob, disc: exp(-p.rate * dt), carry: exp(-p.yield * dt) });
  }
  function treePayoffLegs(p) {
    if (exotic(p) || (p.american && p.product !== 'vanilla'))
      throw Error('Unsupported tree payoff.');
    return checkedLegs(p);
  }
  function treeLegs(p) {
    return treePayoffLegs(p).map(([s, k, n]) => ({
      s,
      k,
      n,
      price: tree({ ...p, product: 'vanilla', side: s, strike: k }).price,
    }));
  }
  // O(n) working memory. Store only the requested rows of the lattice.
  function tree(p, n = p.steps, depth = 0, first = 0) {
    if (!Number.isSafeInteger(depth) || depth < 0 || !Number.isSafeInteger(first) || first < 0)
      throw Error('Use nonnegative integers for the tree window.');
    const spec = lattice(p, n),
      { u, d, dt, prob, disc, carry } = spec,
      L = treePayoffLegs(p);
    const row = new Float64Array(n + 1),
      rows = [];
    const stock = (i, j) => p.spot * exp((i - j) * log(u) + j * log(d));
    for (let i = n; i >= 0; i--) {
      const capture = i === 0 || (i >= first && i <= first + depth),
        cells = [];
      for (let j = 0; j <= i; j++) {
        const end = i === n,
          x = capture || end || p.american ? stock(i, j) : 0;
        if (!Number.isFinite(x)) throw Error('Non-finite tree stock price.');
        const immediate = payoff(L, x),
          upper = row[j],
          lower = row[j + 1];
        const hold = end ? null : disc * (prob * upper + (1 - prob) * lower);
        const exercise = p.american && !end && immediate > hold + 1e-11;
        const value = end ? immediate : p.american ? max(immediate, hold) : hold;
        if (capture) {
          const delta = end ? null : (carry * (upper - lower)) / (x * (u - d));
          const bond = end ? null : (disc * (u * lower - d * upper)) / (u - d);
          if (!end && (!Number.isFinite(delta) || !Number.isFinite(bond)))
            throw Error('Non-finite tree replication. Check the input range.');
          cells.push({ i, j, x, immediate, hold, exercise, value, delta, bond, upper, lower, end });
        }
        row[j] = value;
      }
      if (capture) rows[i] = cells;
    }
    if (!Number.isFinite(row[0])) throw Error('Tree overflow. Reduce the factors or steps.');
    return { ...spec, price: row[0], root: rows[0][0], rows };
  }
  function convergence(p) {
    let pts = [];
    for (const n of new Set(
      [
        1,
        2,
        3,
        4,
        5,
        6,
        8,
        10,
        12,
        15,
        20,
        25,
        30,
        40,
        50,
        60,
        75,
        90,
        100,
        125,
        150,
        175,
        200,
        250,
        300,
        400,
        500,
        p.steps,
      ].filter((x) => x <= p.steps),
    )) {
      try {
        pts.push([n, tree(p, n).price]);
      } catch (e) {
        /* invalid coarse lattice */
      }
    }
    return pts;
  }
  function normal(seed) {
    let state = seed >>> 0,
      spare = null;
    function rand() {
      state = (state + 0x6d2b79f5) >>> 0;
      let a = state;
      a = Math.imul(a ^ (a >>> 15), a | 1);
      a ^= a + Math.imul(a ^ (a >>> 7), a | 61);
      return ((a ^ (a >>> 14)) >>> 0) / 4294967296;
    }
    return () => {
      if (spare !== null) {
        const b = spare;
        spare = null;
        return b;
      }
      const a = sqrt(-2 * log(1 - rand())),
        b = 2 * PI * rand();
      spare = a * Math.sin(b);
      return a * Math.cos(b);
    };
  }
  function pathPay(p, L, last, avg, low, high) {
    if (p.product === 'asian') return payoff(L, avg);
    if (p.product === 'lookback') return payoff(L, p.side === 1 ? high : low);
    if (p.product === 'barrier') {
      const touched = p.knock.startsWith('up') ? high >= p.barrier : low <= p.barrier;
      if (touched !== p.knock.endsWith('in')) return 0;
    }
    return payoff(L, last);
  }
  function hist(data, bins = 38) {
    let a = Infinity,
      b = -Infinity;
    for (const x of data) {
      a = min(a, x);
      b = max(b, x);
    }
    if (a === b) b = a + 1;
    const h = (b - a) / bins,
      counts = new Array(bins).fill(0);
    for (const x of data) counts[min(bins - 1, Math.floor((x - a) / h))]++;
    return counts.map((v, i) => [a + (i + 0.5) * h, v]);
  }
  function mc(p, light = false, spots = null) {
    if (p.american) throw Error('Standard Monte Carlo here uses European exercise.');
    checkDynamics(p);
    const { dates: m, paths: count, paired, time: t, vol: v, rate: r, yield: q, spot: S } = p;
    if (!Number.isSafeInteger(count) || count < (paired ? 4 : 2))
      throw Error('Use an integer path count with at least two independent observations.');
    if (paired && count % 2) throw Error('Antithetic sampling needs an even path count.');
    if (!Number.isSafeInteger(m) || m < 1) throw Error('Use a positive integer observation count.');
    if (count * m > 24000000) throw Error('Limit each run to 24 million path steps.');
    if (!Number.isInteger(p.seed) || p.seed < 0 || p.seed > 0xffffffff)
      throw Error('Use a 32-bit unsigned integer seed.');
    if (
      p.product === 'barrier' &&
      (!isPositive(p.barrier) || !['up-in', 'up-out', 'down-in', 'down-out'].includes(p.knock))
    )
      throw Error('Use a positive finite barrier and a valid knock type.');
    if (spots?.some((spot) => !isPositive(spot))) throw Error('Use positive finite scenario spots.');
    const L = checkedLegs(p),
      N = normal(p.seed),
      dt = t / m,
      drift = (r - q - (v * v) / 2) * dt,
      std = v * sqrt(dt),
      df = exp(-r * t);
    if (![drift, std, df].every(Number.isFinite)) throw Error('Non-finite simulation parameters.');
    const sample = [],
      trace = [],
      step = paired ? 2 : 1,
      batch = max(1, Math.floor(count / (80 * step)));
    const terminal = light ? null : new Float64Array(count),
      pay = light ? null : new Float64Array(count);
    let mean = 0,
      M2 = 0,
      k = 0,
      positive = 0;
    // GBM levels scale linearly with initial spot. Share shocks across scenarios,
    // then re-check the fixed strikes and barriers on each scaled path.
    const means = spots?.map(() => 0),
      square = spots?.map(() => 0);
    const ratios = spots?.map((value) => value / S);
    // S * (spot / S) can round past an inclusive barrier at the initial observation.
    const scaled = (level, i) => (level === S ? spots[i] : level * ratios[i]);
    for (let j = 0; j < count; j += step) {
      let x = S,
        y = S,
        sx = 0,
        sy = 0,
        ax = S,
        bx = S,
        ay = S,
        by = S;
      const show = !light && j < 36,
        A = show ? [S] : null,
        B = show ? [S] : null;
      for (let i = 1; i <= m; i++) {
        const z = std * N();
        x *= exp(drift + z);
        sx += x;
        ax = min(ax, x);
        bx = max(bx, x);
        if (show) A.push(x);
        if (paired) {
          y *= exp(drift - z);
          sy += y;
          ay = min(ay, y);
          by = max(by, y);
          if (show) B.push(y);
        }
      }
      if (!Number.isFinite(bx) || (paired && !Number.isFinite(by)))
        throw Error('Non-finite simulated stock price.');
      const a = pathPay(p, L, x, sx / m, ax, bx),
        b = paired ? pathPay(p, L, y, sy / m, ay, by) : 0;
      positive += (a > 0) + (b > 0);
      if (!light) {
        if (show) {
          sample.push(A);
          if (paired) sample.push(B);
        }
        terminal[j] = x;
        pay[j] = a;
        if (paired) {
          terminal[j + 1] = y;
          pay[j + 1] = b;
        }
      }
      const obs = (df * (a + b)) / step;
      const diff = obs - mean;
      mean += diff / ++k;
      M2 += diff * (obs - mean);
      if (spots)
        for (let l = 0; l < ratios.length; l++) {
          const ratio = ratios[l];
          const f = pathPay(p, L, x * ratio, (sx / m) * ratio, scaled(ax, l), scaled(bx, l));
          const g = paired
            ? pathPay(p, L, y * ratio, (sy / m) * ratio, scaled(ay, l), scaled(by, l))
            : 0;
          const v = (df * (f + g)) / step,
            diff = v - means[l];
          means[l] += diff / k;
          square[l] += diff * (v - means[l]);
        }
      if (!light && (k % batch === 0 || j + step === count)) trace.push([j + step, mean]);
    }
    const se = sqrt(max(0, M2) / (k * (k - 1)));
    if (!Number.isFinite(mean + se) || means?.some((v, i) => !Number.isFinite(v + square[i])))
      throw Error('Non-finite estimate. Check the simulation inputs.');
    return {
      means,
      errors: square?.map((v) => sqrt(max(v, 0) / (k * (k - 1)))),
      price: mean,
      se,
      lo: se > 0 ? mean - 1.96 * se : null,
      hi: se > 0 ? mean + 1.96 * se : null,
      k,
      positive,
      sample,
      trace,
      terminal: light ? [] : hist(terminal),
      pay: light ? [] : hist(pay),
    };
  }
  function treeRisk(p) {
    const t = tree(p, p.steps, 2),
      root = t.root;
    if (root.exercise) return { price: t.price, delta: p.side, gamma: 0 };
    const delta = root.delta;
    const [a, b] = t.rows[1];
    const gamma =
      t.n < 2
        ? null
        : ((a.exercise ? p.side : a.delta) - (b.exercise ? p.side : b.delta)) / (a.x - b.x);
    return checkedResult({ price: t.price, delta, gamma });
  }
  function hedge(risk, unit, hedgeLeg, mult) {
    if (
      !isPositive(mult) ||
      ![unit, risk.delta, hedgeLeg.delta, hedgeLeg.gamma].every(Number.isFinite) ||
      (risk.gamma !== null && !Number.isFinite(risk.gamma))
    )
      throw Error('Use finite hedge inputs and a positive multiplier.');
    const delta = unit * risk.delta,
      gamma = risk.gamma === null ? null : unit * risk.gamma,
      hedgeGamma = hedgeLeg.gamma * mult;
    if (!Number.isFinite(hedgeGamma)) throw Error('Non-finite hedge gamma.');
    const lots = gamma === null || abs(hedgeGamma) < 1e-10 ? null : -gamma / hedgeGamma;
    return checkedResult({
      delta,
      gamma,
      lots,
      stock: lots === null ? null : -delta - lots * mult * hedgeLeg.delta,
    });
  }
  return {
    base,
    exotic,
    legs,
    payoff,
    N,
    bsLeg,
    bs,
    iv,
    tree,
    treeLegs,
    lattice,
    treeRisk,
    convergence,
    mc,
    hedge,
    pathPay,
  };
})();
if (typeof module !== 'undefined') module.exports = Engine;

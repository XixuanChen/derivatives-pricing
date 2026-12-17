'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const E = require('../js/engine.js');
const p = E.base;
const near = (a, b, tol = 1e-8) =>
  assert.ok(Math.abs(a - b) <= tol, a + ' vs ' + b + ' tolerance ' + tol);

test('European benchmark and implied volatility', () => {
  const c = E.bs(p),
    put = E.bs({ ...p, side: -1 });
  near(c.price, 2.14258032);
  near(put.price, 6.880408172);
  near(c.parts[0].itm, 0.304010063);
  near(E.iv(p, c.price), 0.2);
  for (const invalid of [111, null, NaN, Infinity]) assert.equal(E.iv(p, invalid), null);
  assert.equal(E.iv({ ...p, product: 'butterfly' }, 0.4), null);
});

test('pricing engines reject non-finite market data and invalid legs', () => {
  for (const changes of [
    { spot: NaN },
    { strike: Infinity },
    { time: 0 },
    { vol: NaN },
    { rate: -Infinity },
    { yield: NaN },
    { side: 0 },
    { product: 'vertical', width: NaN },
    { product: 'butterfly', width: p.strike },
  ]) {
    const input = { ...p, ...changes };
    for (const price of [E.bs, E.tree, E.mc]) assert.throws(() => price(input), /finite/);
  }
  assert.throws(() => E.bsLeg(p, 1, NaN), /strike/);
  assert.throws(() => E.tree({ ...p, manual: true, up: Infinity }), /factors/);
  assert.throws(() => E.mc({ ...p, product: 'barrier', barrier: NaN }), /barrier/);
  assert.throws(() => E.mc(p, true, [90, NaN]), /scenario/);
});

test('finite inputs that overflow cannot silently produce unusable prices or hedges', () => {
  assert.throws(() => E.bs({ ...p, rate: -5000 }), /Non-finite/);
  assert.throws(() => E.tree({ ...p, spot: Number.MAX_VALUE, steps: 1 }), /Non-finite/);
  const input = { ...p, paths: 4, dates: 1 };
  assert.throws(() => E.mc({ ...input, side: -1, rate: 5000 }), /Non-finite/);
  assert.throws(() => E.mc({ ...input, rate: 4 }, true, [Number.MAX_VALUE]), /Non-finite/);
  const hedge = { delta: 0.5, gamma: Number.MAX_VALUE };
  assert.throws(() => E.hedge(E.bs(p), 100, hedge, 100), /Non-finite/);
});

test('zero sampled variation does not produce a spurious confidence interval', () => {
  const m = E.mc({ ...p, product: 'barrier', knock: 'up-out', barrier: p.spot });
  assert.equal(m.price, 0);
  assert.equal(m.se, 0);
  assert.equal(m.lo, null);
  assert.equal(m.hi, null);
});

test('invalid counts and seeds are rejected before pricing', () => {
  for (const invalid of [0, -1, 1.5, NaN, Infinity]) {
    assert.throws(() => E.tree(p, invalid), /step count/);
    assert.throws(() => E.mc({ ...p, dates: invalid }), /observation count/);
    assert.throws(() => E.mc({ ...p, paths: invalid, paired: false }), /path count/);
  }
  for (const seed of [-1, 0.1, NaN, 2 ** 32]) assert.throws(() => E.mc({ ...p, seed }), /seed/);
  assert.throws(() => E.mc({ ...p, paths: 2 }), /independent/);
  assert.throws(() => E.mc({ ...p, paths: 1, paired: false }), /independent/);
  assert.throws(() => E.mc({ ...p, dates: 500, paths: 50000 }), /24 million/);
  assert.equal(E.mc({ ...p, paths: 4, seed: 0 }, true).k, 2);
});

test('dividend-adjusted put-call parity at negative and positive rates', () => {
  for (const rate of [-0.02, 0.03, 0.15])
    for (const spot of [50, 100, 145]) {
      const m = { ...p, rate, spot, yield: 0.07, time: 1.5 };
      near(
        E.bs(m).price - E.bs({ ...m, side: -1 }).price,
        spot * Math.exp(-m.yield * m.time) - p.strike * Math.exp(-rate * m.time),
      );
    }
});

test('analytic Greeks agree with independent central differences', () => {
  for (const side of [1, -1]) {
    const m = { ...p, side, yield: 0.032 },
      a = E.bs(m);
    const at = (k, h) => E.bs({ ...m, [k]: m[k] + h }).price;
    const slope = (k, h) => (at(k, h) - at(k, -h)) / (2 * h);
    near(a.delta, slope('spot', 0.001), 1e-7);
    near(a.gamma, (at('spot', 0.01) + at('spot', -0.01) - 2 * a.price) / 0.0001, 1e-7);
    near(a.theta, -slope('time', 0.0001) / 365, 1e-7);
    near(a.vega, slope('vol', 0.00001) / 100, 1e-7);
    near(a.rho, slope('rate', 0.00001) / 100, 1e-7);
  }
});

test('manual one-period tree with zero carry', () => {
  const x = E.tree({ ...p, rate: 0, strike: 100, steps: 1, manual: true, up: 1.2, down: 0.9 });
  near(x.prob, 1 / 3);
  near(x.root.delta, 2 / 3);
  near(x.root.bond, -60);
  near(x.price, 20 / 3);
  assert.throws(() => E.tree({ ...p, manual: true, up: 1.15, down: 1.1 }), /No-arbitrage/);
});

test('continuation is exactly replicated at every nonterminal node', () => {
  const x = E.tree({ ...p, yield: 0.06, side: -1, american: true }, 12, 12);
  for (const row of x.rows)
    for (const node of row) {
      if (node.end) {
        near(node.value, node.immediate);
        continue;
      }
      near(node.hold, node.delta * node.x + node.bond);
      near(node.value, Math.max(node.hold, node.immediate));
    }
});

test('early exercise and convergence', () => {
  near(E.tree(p, 800).price, E.bs(p).price, 0.004);
  near(E.tree({ ...p, american: true }).price, E.tree(p).price);
  const put = { ...p, side: -1, rate: 0.1, spot: 90 };
  assert.ok(E.tree({ ...put, american: true }).price > E.tree(put).price);
  assert.throws(() => E.mc({ ...put, american: true }));
  assert.throws(() => E.bs({ ...put, american: true }));
});

test('reproducible simulation and standard errors for independent pairs', () => {
  const a = E.mc(p);
  near(a.price, E.mc(p, true).price);
  near(a.k, p.paths / 2);
  assert.ok(Math.abs(E.bs(p).price - a.price) < 4 * a.se);
  assert.ok(a.lo < a.price && a.hi > a.price);
  const u = { ...p, paths: 100, paired: false, dates: 1 };
  near(E.mc(u, true).k, 100);
  assert.throws(() => E.mc({ ...u, paths: 101, paired: true }));
});

test('per-path arithmetic average, extrema, inclusive barriers', () => {
  const m = { ...p, strike: 100 },
    L = E.legs(m);
  const path = (product, knock, barrier = 120) =>
    E.pathPay({ ...m, product, knock, barrier }, L, 110, 105, 85, 120);
  near(path('asian'), 5);
  near(path('lookback'), 20);
  near(path('barrier', 'up-out'), 0);
  near(path('barrier', 'up-in'), 10);
  near(path('barrier', 'down-in', 85), 10);
  near(path('barrier', 'down-in', 84), 0);
  const put = { ...m, side: -1, product: 'lookback' };
  near(E.pathPay(put, E.legs(put), 110, 105, 85, 120), 15);
});

test('knock-in plus knock-out equals vanilla using common draws', () => {
  const base = { ...p, paths: 2500 };
  const val = (knock) => E.mc({ ...base, product: 'barrier', knock, barrier: 115 }, true).price;
  near(val('up-in') + val('up-out'), E.mc(base, true).price);
  near(
    E.mc({ ...base, dates: 1, product: 'asian' }, true).price,
    E.mc({ ...base, dates: 1 }, true).price,
  );
});

test('multi-leg payoff signs and three pricing methods', () => {
  for (const product of ['straddle', 'strangle', 'vertical', 'butterfly']) {
    const m = { ...p, product };
    const a = E.bs(m),
      b = E.mc(m, true);
    near(a.price, E.tree(m, 800).price, 0.012);
    near(a.price, b.price, 4 * b.se);
    near(E.payoff(E.legs(m), 105), product === 'butterfly' ? 10 : 0);
  }
});

test('tree legs reproduce their package on both coarse CRR and manual lattices', () => {
  for (const product of ['straddle', 'strangle', 'vertical', 'butterfly']) {
    for (const opts of [{ steps: 1 }, { steps: 5, manual: true, up: 1.17, down: 0.92, side: -1 }]) {
      const input = { ...p, product, ...opts };
      const parts = E.treeLegs(input);
      assert.deepEqual(parts.map(({ s, k, n }) => [s, k, n]), E.legs(input));
      near(parts.reduce((sum, leg) => sum + leg.n * leg.price, 0), E.tree(input).price);
    }
  }
  assert.throws(() => E.treeLegs({ ...p, product: 'barrier' }), /Unsupported/);
  assert.throws(() => E.treeLegs({ ...p, product: 'vertical', american: true }), /Unsupported/);
});

test('delta-gamma neutralization uses both multipliers and position sign', () => {
  const book = E.bs(p),
    hedge = E.bs({ ...p, time: 0.5, strike: 100 });
  for (const size of [-300, 100]) {
    const h = E.hedge(book, size, hedge, 50);
    near(h.lots * hedge.gamma * 50 + h.gamma, 0);
    near(h.stock + h.lots * hedge.delta * 50 + h.delta, 0);
  }
});

test('hedging distinguishes an unavailable gamma from a zero gamma', () => {
  const risk = E.treeRisk({ ...p, american: true, steps: 1 });
  const hedge = E.bs(p);
  const book = E.hedge(risk, 100, hedge, 100);
  near(book.delta, risk.delta * 100);
  for (const k of ['gamma', 'lots', 'stock']) assert.equal(book[k], null);
  near(E.hedge({ ...risk, gamma: 0 }, 100, hedge, 100).lots, 0);
  assert.throws(() => E.hedge(hedge, NaN, hedge, 100), /finite/);
  assert.throws(() => E.hedge(hedge, 100, hedge, 0), /multiplier/);
});

test('shared simulation grid agrees with independent full repricing', () => {
  const spots = [82, 97, 118, 130];
  for (const product of ['asian', 'lookback', 'barrier']) {
    const input = { ...p, product, paths: 1500 };
    const grid = E.mc(input, true, spots);
    spots.forEach((spot, i) => {
      const result = E.mc({ ...input, spot }, true);
      near(result.price, grid.means[i]);
      near(result.se, grid.errors[i]);
    });
  }
});

test('scaled paths preserve exact initial barrier touches in both directions', () => {
  // For both scenarios, spot * (barrier / spot) rounds to the untriggered side.
  for (const [spot, barrier, direction, side] of [[75, 61.5, 'up', -1], [80, 84.8, 'down', 1]]) {
    for (const paired of [true, false]) {
      const input = { ...p, spot, strike: barrier, side, paths: 100, dates: 1, paired };
      const vanilla = E.mc({ ...input, spot: barrier }, true);
      assert.ok(vanilla.price > 0);
      for (const kind of ['in', 'out']) {
        const contract = { ...input, product: 'barrier', barrier, knock: direction + '-' + kind };
        const grid = E.mc(contract, true, [barrier]);
        near(grid.means[0], kind === 'in' ? vanilla.price : 0);
        near(grid.errors[0], kind === 'in' ? vanilla.se : 0);
      }
    }
  }
});

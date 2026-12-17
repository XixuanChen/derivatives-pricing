'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const E = require('../js/engine.js');
const Scenarios = require('../js/scenarios.js');

test('European grid retains the exact inputs and reprices a multi-leg product', () => {
  const p = { ...E.base, spot: 125.8, vol: 0.17, product: 'vertical' };
  const { xs, vs, matrix, errors, steps, paths } = Scenarios.grid(p);
  assert.equal(xs.length, 21);
  assert.equal(vs.length, 21);
  assert.equal(xs[10], p.spot);
  assert.equal(vs[10], p.vol);
  assert.equal(matrix[10][10], E.bs(p).price);
  assert.equal(matrix[0][20], E.bs({ ...p, spot: 163.54, vol: 0.085 }).price);
  assert.equal(errors, null);
  assert.equal(steps, null);
  assert.equal(paths, null);
});

test('knock-out grids include decimal barrier touches at the center and other spots', () => {
  for (const [spot, knock, barrier, column] of [
    [125.8, 'up-out', 125.8, 5],
    [100.02, 'down-out', 100.02, 5],
    [125.8, 'up-out', 95.608, 1],
    [100.02, 'down-out', 118.0236, 8],
  ]) {
    const p = {
      ...E.base,
      product: 'barrier',
      spot,
      knock,
      barrier,
      paths: 200,
      dates: 1,
      strike: 50,
    };
    const { xs, vs, matrix, errors, paths } = Scenarios.grid(p);
    assert.equal(xs[column], barrier);
    assert.equal(vs[5], p.vol);
    assert.equal(paths, p.paths);
    assert.ok(matrix.every((row) => row[column] === 0));
    assert.ok(errors.every((row) => row[column] === 0));
    assert.ok(matrix[5][knock === 'up-out' ? column - 1 : column + 1] > 0);
  }
});

test('shared prices and errors match direct runs with the same capped sample', () => {
  for (const product of ['asian', 'lookback']) {
    const p = { ...E.base, product, paths: 4000, dates: 4 };
    const { xs, vs, matrix, errors, paths, steps } = Scenarios.grid(p);
    assert.equal(paths, 3000);
    assert.equal(steps, null);
    for (const [i, j] of [[5, 5], [8, 9], [6, 1]]) {
      const direct = E.mc({ ...p, spot: xs[i], vol: vs[j], paths }, true);
      assert.ok(Math.abs(matrix[j][i] - direct.price) < 1e-10);
      assert.ok(Math.abs(errors[j][i] - direct.se) < 1e-10);
    }
  }
});

test('American grid respects the selected steps and the usual 120-step cap', () => {
  const p = { ...E.base, american: true };
  assert.equal(Scenarios.grid({ ...p, steps: 25 }).steps, 25);
  assert.equal(Scenarios.grid({ ...p, steps: 500 }).steps, 120);
  assert.throws(() => Scenarios.grid({ ...p, manual: true }), /CRR/);
});

test('American grid uses a common step count strictly above the tightest CRR limit', () => {
  const p = { ...E.base, american: true, steps: 500, rate: 0.05, vol: 0.01, time: 2 };
  const { xs, vs, matrix, steps, errors, paths } = Scenarios.grid(p);
  assert.equal(steps, 201);
  assert.equal(errors, null);
  assert.equal(paths, null);
  assert.ok(matrix.flat().every(Number.isFinite));
  assert.equal(matrix[5][5], E.tree(p, steps).price);
  assert.equal(matrix[0][8], E.tree({ ...p, spot: xs[8], vol: vs[0] }, steps).price);
  assert.equal(Scenarios.grid({ ...p, steps: 100, rate: 0, yield: 0.05 }).steps, 201);
  // Floating-point subtraction makes the theoretical nine-step boundary slightly smaller.
  const edge = { ...p, rate: 0.03, yield: 0.02, vol: 0.02, time: 9, steps: 7 };
  assert.equal(Scenarios.grid(edge).steps, 10);
});

test('American grid keeps priceable rows when some would require more than 1500 steps', () => {
  const p = { ...E.base, american: true, steps: 1500, rate: 0.35, vol: 0.01, time: 2.5 };
  const { steps, matrix, vs } = Scenarios.grid(p);
  assert.equal(steps, 1500);
  assert.ok(matrix[0].every((price) => price === null));
  assert.ok(matrix[10].every(Number.isFinite));
  assert.equal(matrix[10][5], E.tree({ ...p, vol: vs[10] }, steps).price);
});

'use strict';
const Scenarios = (() => {
  const E = typeof module === 'undefined' ? Engine : require('./engine.js');

  function axis(center, spanPercent, n) {
    return Array.from({ length: n + 1 }, (_, i) => {
      if (i === n / 2) return center;
      const percent = 100 + ((2 * i - n) * spanPercent) / n;
      // Keep decimal grid points on their intended side of inclusive barriers.
      return Number(((center * percent) / 100).toPrecision(15));
    });
  }

  function crrSteps(p, minVol) {
    // Strict CRR condition: n > T ((r - q) / sigma)^2. The lowest vol binds.
    const limit = p.time * ((p.rate - p.yield) / minVol) ** 2;
    const n = Math.max(Math.min(p.steps, 120), Math.floor(limit) + 1);
    if (n >= 1500) return 1500;
    try {
      E.lattice({ ...p, vol: minVol }, n);
      return n;
    } catch {
      // Rounding near an integral limit can still give equal growth and up/down.
      return n + 1;
    }
  }

  function grid(p) {
    if (p.american && p.manual) throw Error('Volatility scenarios require CRR factors.');
    const exotic = E.exotic(p);
    const n = p.american || exotic ? 10 : 20;
    const xs = axis(p.spot, 30, n);
    const vs = axis(p.vol, 50, n);
    if (exotic) {
      const paths = Math.min(p.paths, 3000);
      // A fixed seed shares shocks across volatility rows and scaled spot paths.
      const rows = vs.map((vol) => E.mc({ ...p, vol, paths }, true, xs));
      const matrix = rows.map((row) => row.means);
      const errors = rows.map((row) => row.errors);
      return { xs, vs, matrix, errors, paths, steps: null };
    }

    const steps = p.american ? crrSteps(p, vs[0]) : null;
    function value(spot, vol) {
      if (!p.american) return E.bs({ ...p, spot, vol }).price;
      try {
        return E.tree({ ...p, spot, vol }, steps).price;
      } catch {
        // Keep other scenarios visible when a tree exceeds the numerical limits.
        return null;
      }
    }
    const matrix = vs.map((vol) => xs.map((spot) => value(spot, vol)));
    return { xs, vs, matrix, errors: null, paths: null, steps };
  }

  return { grid };
})();
if (typeof module !== 'undefined') module.exports = Scenarios;

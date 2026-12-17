'use strict';

// Self-contained examples keep the user's contract, position and simulation seed intact.
const Guide = (() => {
  const E = Engine;
  const example = { ...E.base };
  const usd = (v) => (v < 0 ? '−' : '') + '$' + Math.abs(v).toFixed(2);
  const { price, delta, gamma } = E.bs(example);
  const blue = 'var(--blue)', gold = 'var(--gold)', mint = 'var(--mint)',
    violet = 'var(--violet)', coral = 'var(--coral)';
  const text = (x, y, value, color = '#bfbfbf', anchor = 'middle') =>
    `<text x="${x}" y="${y}" fill="${color}" text-anchor="${anchor}">${value}</text>`;
  const line = (x1, y1, x2, y2, color = '#3c3c3c', dash = '') =>
    `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-dasharray="${dash}"/>`;
  const curve = (points, color, width = 2.5) =>
    `<polyline points="${points.join(' ')}" fill="none" stroke="${color}" stroke-linejoin="round" stroke-width="${width}"/>`;
  const dot = (x, y, color) =>
    `<circle cx="${x}" cy="${y}" r="4.5" stroke="#111" stroke-width="2" fill="${color}"/>`;

  // A shared plot frame for payoff, path, volatility and hedge examples.
  function frame(xTicks, yTicks, xUnit, yUnit) {
    const scale = (ticks, start, end) => (v) =>
      start + ((v - ticks[0]) * (end - start)) / (ticks.at(-1) - ticks[0]);
    const x = scale(xTicks, 46, 332), y = scale(yTicks, 162, 19);
    const grid = yTicks.map((v) =>
      line(46, y(v), 332, y(v), v === 0 ? '#777' : '#313131') +
      text(38, y(v) + 4, yUnit(v), '#bfbfbf', 'end')).join('') +
      xTicks.map((v) => text(x(v), 184, xUnit(v))).join('');
    return { x, y, grid };
  }
  function payoff(s) {
    const { x, y, grid } = frame([90, 100, 110, 120], [-250, 0, 500, 1000, 1500],
      (v) => '$' + v, (v) => v);
    const pnl = (v) => 100 * (Math.max(0, v - example.strike) - price);
    const even = example.strike + price, color = pnl(s) >= 0 ? mint : coral;
    const draw = (xs, c) => curve(xs.map((v) => [x(v), y(pnl(v))]), c);
    return {
      value: usd(pnl(s)), color,
      graphic: grid + draw([90, example.strike, even], coral) + draw([even, 120], mint) +
        line(x(even), 86, x(even), y(0), gold, '3 3') +
        text(x(even) - 4, 77, 'Break-even ' + usd(even), gold, 'end') +
        line(x(s), y(pnl(s)), x(s), 162, '#aaa', '3 3') +
        dot(x(even), y(0), gold) + dot(x(s), y(pnl(s)), color),
      note: 'One long call × 100 units · Entry ' + usd(price * 100),
    };
  }

  function lattice(spot) {
    const t = E.tree({ ...example, american: true, side: -1, rate: 0.1, spot }, 2, 2);
    let branches = '', nodes = '';
    t.rows.forEach((row, i) => row.forEach((node, j) => {
      const x = 48 + 127 * i, y = 97 + (2 * j - i) * 35;
      if (i < 2)
        branches += line(x, y, x + 127, y - 35, '#536990') +
          line(x, y, x + 127, y + 35, '#536990');
      const color = node.exercise ? mint : blue;
      nodes += `<rect x="${x - 41}" y="${y - 24}" width="82" height="48" rx="7"
        stroke="${color}" fill="${node.exercise ? '#15332a' : '#192436'}"/>` +
        text(x, y - 4, usd(node.x), '#fff') + text(x, y + 13, usd(node.value), color);
    }));
    return {
      value: usd(t.price), color: t.root.exercise ? mint : blue,
      graphic: branches + nodes,
      note: `Exercise now ${usd(t.root.immediate)} · Continue ${usd(t.root.hold)}`,
    };
  }

  function paths(barrier) {
    const { sample } = E.mc({ ...example, dates: 12, paths: 6 });
    const { x, y, grid } = frame([0, 3, 6, 9, 12], [80, 95, 110, 125],
      (v) => v === 0 ? 'Today' : v, (v) => '$' + v);
    let hits = 0, graphic = grid;
    for (const path of sample) {
      const i = path.findIndex((s) => s >= barrier);
      graphic += curve(path.map((s, j) => [x(j), y(s)]), i < 0 ? violet : '#b46e70', 1.7);
      if (i >= 0) {
        hits++;
        graphic += dot(x(i), y(path[i]), coral);
      }
    }
    return {
      value: hits + ' of 6', color: coral,
      graphic: graphic + line(46, y(barrier), 332, y(barrier), gold, '5 4'),
      note: '<span style="color:var(--gold)">Dashed barrier</span> · Dots mark first hits',
    };
  }

  function volatility(premium) {
    const { x, y, grid } = frame([0, 10, 20, 30, 40, 50], [0, 2, 4, 6, 8],
      (v) => v + '%', (v) => '$' + v);
    const iv = E.iv(example, premium) * 100;
    const points = Array.from({ length: 50 }, (_, i) =>
      [x(i + 1), y(E.bs({ ...example, vol: (i + 1) / 100 }).price)]);
    return {
      value: iv.toFixed(2) + '%', color: gold,
      graphic: grid + curve(points, gold) + line(46, y(premium), x(iv), y(premium), mint, '4 3') +
        line(x(iv), y(premium), x(iv), y(0), mint, '4 3') + dot(x(iv), y(premium), mint),
      note: 'Call premium ($) against annual volatility (%)',
    };
  }

  function heatmap(strike) {
    const xs = [80, 90, 100, 110, 120];
    const rows = [30, 25, 20, 15, 10];
    const matrix = rows.map((v) => xs.map((spot) =>
      E.bs({ ...example, spot, strike, vol: v / 100 }).price));
    const high = Math.max(...matrix.flat());
    let graphic = xs.map((s, i) => text(72 + i * 61, 184, '$' + s)).join('');
    rows.forEach((v, j) => {
      const y = 4 + j * 33;
      graphic += text(34, y + 20, v + '%', '#bfbfbf', 'end');
      matrix[j].forEach((value, i) => {
        const x = 43 + i * 61;
        const { fill, text: ink } = Charts.shade(value / high);
        graphic += `<rect x="${x}" y="${y}" width="58" height="30" rx="4" fill="${fill}"
          stroke="${i === 2 && j === 2 ? gold : 'none'}" stroke-width="2"/>` +
          text(x + 29, y + 20, value.toFixed(2), ink);
      });
    });
    return {
      value: usd(matrix[2][2]), color: gold, graphic,
      note: 'Volatility by row · Spot by column · USD per unit',
    };
  }

  function hedge(move) {
    const { x, y, grid } = frame([-10, -5, 0, 5, 10], [-200, 0, 200, 400, 600],
      (v) => v + '%', (v) => v);
    // This $100 starting spot makes a 1% shock a $1 change.
    const hedged = (v) => 0.5 * gamma * 100 * v * v;
    const raw = (v) => hedged(v) + delta * 100 * v;
    const draw = (fn, color) =>
      curve(Array.from({ length: 41 }, (_, i) => [x(i / 2 - 10), y(fn(i / 2 - 10))]), color) +
      dot(x(move), y(fn(move)), color);
    return {
      value: usd(hedged(move)), color: blue,
      graphic: grid + line(x(move), 19, x(move), 162, '#999', '4 3') +
        draw(raw, coral) + draw(hedged, blue),
      note: `<span style="color:${coral}">Unhedged ${usd(raw(move))}</span> · <span style="color:${blue}">Delta hedged ${usd(hedged(move))}</span>`,
    };
  }

  const lessons = {
    overview: {
      title: 'Read a call’s profit and loss',
      steps: [
        '<b>Start with the default call.</b> Spot is $100, strike is $105 and expiry is three months away. Use Reset, then Recalculate to return to these inputs.',
        '<b>Compare the prices.</b> Each model quotes one unit. The $2.1426 Black–Scholes price gives a $214.26 entry cost for 100 units.',
        '<b>Move the slider.</b> Below $105 the call pays nothing. Above $107.14 the payoff covers the premium and the position earns a profit.',
      ],
      metric: 'P&L at expiry', draw: payoff,
      range: ['Spot at expiry', 90, 120, 1, 110, usd],
    },
    tree: {
      title: 'When is early exercise better?',
      steps: [
        '<b>Choose Vanilla → Put → American.</b> Use the default $105 strike, set the rate to 10% and choose 2 tree steps.',
        '<b>Read a node.</b> Stock is on top and put value is below. Select a node in the dashboard to inspect its calculation.',
        '<b>Lower spot to $95.</b> Green nodes favor exercise. At the root, collecting $10 now beats the value of continuing.',
      ],
      metric: 'American put', draw: lattice,
      range: ['Starting spot', 90, 115, 1, 100, usd],
    },
    mc: {
      title: 'Follow a barrier crossing',
      steps: [
        '<b>Choose Barrier → Up & out.</b> These six paths start at $100 with seed 42 and 12 observations after today.',
        '<b>Lower the barrier to $100.</b> All six paths knock out immediately. A touch today or at any observation counts.',
        '<b>Replay the paths.</b> Replay animates the same sample. For a new sample, change Seed and select Recalculate. Use the standard error to check precision.',
      ],
      metric: 'Paths knocked out', draw: paths,
      range: ['Up-and-out barrier', 100, 125, 1, 106, usd],
    },
    bs: {
      title: 'Infer volatility from a price',
      steps: [
        '<b>Choose a European vanilla call.</b> This example uses $100 spot, $105 strike, 0.25 years, a 1% rate and zero dividends.',
        '<b>Enter a premium per unit.</b> The default call costs about $2.14 at 20% volatility. The curve maps volatility to price.',
        '<b>Move the premium.</b> Follow the dotted line across to the curve, then down to implied volatility. The dashboard leaves your volatility input unchanged.',
      ],
      metric: 'Implied volatility', draw: volatility,
      range: ['Entry premium per unit', 0.1, 7.9, 0.01, 2.14, usd],
    },
    risk: {
      title: 'Read the price heatmap',
      steps: [
        '<b>Start at the outline.</b> The center uses the current spot and volatility. This example starts at $100 and 20%.',
        '<b>Read across, then up.</b> Move right for higher spot or up for higher volatility. Each cell prices one long call. Change the strike to reprice the grid.',
        '<b>Explore the surface.</b> Drag to rotate it or use the left and right arrow keys. Hover to inspect a scenario. Export CSV saves the full grid.',
      ],
      metric: 'Center price', draw: heatmap,
      range: ['Call strike', 90, 120, 1, 105, usd],
    },
    hedge: {
      title: 'Offset the first price move',
      steps: [
        '<b>Read position delta.</b> One default call contract has about +33.98 shares of exposure. Selling 33.98 shares offsets that initial slope.',
        '<b>Change spot.</b> Compare the unhedged line with the blue delta hedge. The remaining curve reflects gamma in this local approximation.',
        '<b>Add a second option.</b> The dashboard shows both fractional and rounded hedge sizes. Check remaining gamma after rounding.',
      ],
      metric: 'Delta-hedged P&L', draw: hedge,
      range: ['Spot change', -10, 10, 1, 5, (v) => (v > 0 ? '+' : '') + v + '%'],
    },
  };

  const reference = `<div class="guide-reference">
    <section><h3>Pricing inputs</h3>
      <p>On small screens, open <b>Edit inputs</b>. Make your changes, then select <b>Recalculate</b> once. Results keep their previous values until then. <b>Discard changes</b> restores the last inputs.</p>
      <p>Use dollars for spot and strike, years for maturity and annual percentages for volatility, rate and dividend yield. Enter 20 for 20%.</p>
      <p>A ticker lookup replaces spot and historical volatility only. Rates and yield compound continuously. Position value equals unit price × contracts × multiplier, with a negative sign for short positions.</p>
    </section>
    <section><h3>Which model applies?</h3>
      <p><b>European vanilla and spreads</b> use all three models. The overview uses Black–Scholes as its benchmark. The tree tab prices every leg on the same lattice.</p>
      <p><b>American options</b> use the binomial tree. <b>Asian, barrier and lookback options</b> use Monte Carlo with discrete observations.</p>
    </section>
    <section><h3>Strategy legs</h3>
      <p><b>Straddle</b> buys a call and put at the same strike. <b>Strangle</b> moves the put down and call up by one spacing.</p>
      <p><b>Vertical</b> buys at the input strike and sells one spacing higher for calls or lower for puts. <b>Butterfly</b> buys both wings and sells two at the center. Short reverses each leg.</p>
    </section>
    <section><h3>What the estimates cover</h3>
      <p>Antithetic sampling pairs opposite shocks, so use an even path count. The limit is 24 million path steps. Confidence intervals measure sampling error only. Tree prices can oscillate with step count.</p>
      <p>These educational examples assume constant rates, yield and volatility. Paths are risk-neutral simulations. P&amp;L excludes fees, financing, taxes and earlier exercise.</p>
    </section>
  </div>`;

  function open(active, tabs, icon, showReference) {
    const dialog = document.querySelector('#dialog');
    const root = document.querySelector('#inner');
    dialog.classList.add('guide');
    root.innerHTML = `<h2 id="dialog-title">Dashboard guide</h2>
      <div class="guide-nav" role="group" aria-label="Guide topic">
        ${Object.entries(tabs).map(([id, name]) =>
          `<button type="button" data-topic="${id}">${icon(id)}${name}</button>`).join('')}
      </div>
      <div class="guide-lesson"></div>
      <details><summary>Inputs, strategies &amp; assumptions ${icon('down')}</summary>${reference}</details>`;
    const lesson = root.querySelector('.guide-lesson');
    const buttons = root.querySelectorAll('[data-topic]');
    function show(id) {
      for (const button of buttons)
        button.setAttribute('aria-pressed', String(button.dataset.topic === id));
      const { title, steps, metric, range, draw } = lessons[id];
      const [label, min, max, step, initial, format] = range;
      lesson.innerHTML = `<div class="guide-demo">
          <div class="guide-reading">${metric}<strong></strong></div>
          <svg viewBox="0 0 350 194" role="img" aria-label="${title}"></svg>
          <div class="guide-note"></div>
          <label for="guide-slider">${label} <output for="guide-slider"></output></label>
          <input type="range" id="guide-slider" min="${min}" max="${max}" step="${step}" value="${initial}">
        </div>
        <div class="guide-copy">
          <h3>${title}</h3>
          <ol>${steps.map((s) => `<li>${s}</li>`).join('')}</ol>
          <a class="link" href="#${id}">Go to ${tabs[id]} ${icon('arrow')}</a>
        </div>
        <small>These examples use separate inputs. Your dashboard settings stay the same.</small>`;
      const slider = lesson.querySelector('input');
      function update() {
        const { value, color, graphic, note } = draw(slider.valueAsNumber);
        const reading = lesson.querySelector('strong');
        reading.textContent = value;
        reading.style.color = color;
        lesson.querySelector('svg').innerHTML = graphic;
        lesson.querySelector('.guide-note').innerHTML = note;
        lesson.querySelector('output').textContent = format(slider.valueAsNumber);
        slider.setAttribute('aria-valuetext', format(slider.valueAsNumber) + ', ' + metric + ' ' + value);
      }
      slider.oninput = update;
      lesson.querySelector('a').onclick = () => dialog.close();
      update();
    }
    for (const button of buttons) button.onclick = () => show(button.dataset.topic);
    show(active);
    const details = root.querySelector('details');
    details.open = showReference;
    dialog.showModal();
    dialog.scrollTop = showReference ? details.offsetTop : 0;
  }
  return { open };
})();

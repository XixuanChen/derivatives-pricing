'use strict';
const E = Engine,
  C = Charts,
  { chart } = C;
const benchmark = 'var(--benchmark)',
  binomial = 'var(--binomial)',
  simulation = 'var(--simulation)',
  mint = 'var(--mint)',
  coral = 'var(--coral)',
  blue = 'var(--blue)',
  gold = 'var(--gold)';
const $ = (s) => document.querySelector(s),
  $$ = (s) => [...document.querySelectorAll(s)];
const icons = {
  overview: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  tree: 'M2 12h5M7 12l7-7h5M7 12l7 7h5 M19 3h3v4h-3zM19 17h3v4h-3z',
  mc: 'M3 16l6-7 5 3 7-9M3 16l6-2 5 5 7-4',
  bs: 'M3 19h18M3 16C12 16 7 4 12 4s0 12 9 12',
  risk: 'M4 20V10m8 10V4m8 16v-7',
  inputs:
    'M3 7h5m4 0h9M3 17h9m4 0h5M8 7a2 2 0 1 1 4 0 2 2 0 1 1-4 0m4 10a2 2 0 1 1 4 0 2 2 0 1 1-4 0',
  hedge: 'M12 2l8 4v6q0 6-8 10-8-4-8-10V6zM8 12l3 3 5-6',
  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M9 9a3 3 0 1 1 4 2.8q-1 .3-1 2.2M12 17h.1',
  reset: 'M3 11a9 9 0 1 1 2 7M3 4v7h7',
  download: 'M12 3v12m-5-5 5 5 5-5M3 15v5h18v-5',
  run: 'M21 9a9 9 0 0 0-15-3L3 9m0-6v6h6m-6 6a9 9 0 0 0 15 3l3-3m0 6v-6h-6',
  close: 'M6 6l12 12M18 6 6 18',
  back: 'M19 12H5m6-6-6 6 6 6',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0M15 15l6 6',
  code: 'M8 6l-6 6 6 6M16 6l6 6-6 6M14 3l-4 18',
  arrow: 'M5 12h14m-6-6 6 6-6 6',
  down: 'M5 9l7 7 7-7',
  play: 'M6 4v16l13-8z',
};
const icon = (k) =>
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="' +
  icons[k] +
  '"/></svg>';
const tabs = {
  overview: 'Overview',
  tree: 'Binomial tree',
  mc: 'Monte Carlo',
  bs: 'Black–Scholes',
  risk: 'Sensitivity',
  hedge: 'Hedging',
};
const names = {
  vanilla: 'Vanilla',
  asian: 'Asian',
  barrier: 'Barrier',
  lookback: 'Lookback',
  vertical: 'Vertical spread',
  straddle: 'Straddle',
  strangle: 'Strangle',
  butterfly: 'Butterfly',
};
const strategy = () => ['strangle', 'straddle', 'vertical', 'butterfly'].includes(p.product);
const pct = (x, d = 2) => num(x * 100, d) + '%';
const num = (x, d = 4) =>
  !Number.isFinite(x)
    ? '—'
    : Math.abs(x) > 1e8
      ? x.toExponential(3)
      : Number(x.toFixed(d)).toLocaleString('en-US', {
          minimumFractionDigits: d,
          maximumFractionDigits: d,
        });
const cash = (x, d = 4) =>
  Number.isFinite(x) ? (x < 0 ? '−' : '') + '$' + num(Math.abs(x), d) : '—';
const signed = (x, d = 4) => (Number.isFinite(x) ? (x > 0 ? '+' : '') + num(x, d) : '—');
const type = (s) => (s === 1 ? 'Call' : 'Put');
const units = () => p.position * p.contracts * p.multiplier;
const L = () => E.legs(p),
  isPath = () => E.exotic(p);
const title = () =>
  p.product === 'vanilla'
    ? type(p.side)
    : names[p.product] + (strategy() ? '' : ' ' + type(p.side));
const axis = (lo, hi, n) => Array.from({ length: n + 1 }, (_, i) => lo + ((hi - lo) * i) / n);
const series = (name, color, data, other = {}) => ({ name, color, data, ...other });
function legend(ss) {
  const entries = ss.map((s) => {
    let ink = s.color;
    let pattern = s.dash === 'dot' ? 'dotted' : s.dash ? 'dashed' : '';
    if (s.negativeColor && s.data.some(([, y]) => y < 0)) {
      if (s.data.some(([, y]) => y > 0)) {
        ink = 'linear-gradient(to right,' + s.negativeColor + ' 50%,' + s.color + ' 50%)';
        pattern = 'multicolor';
      } else ink = s.negativeColor;
    } else if (s.swatch) {
      ink = s.swatch;
      pattern = 'multicolor';
    }
    return '<span><i class="' + pattern + '" style="--ink:' + ink + '"></i>' + s.name + '</span>';
  });
  return '<div class="legend">' + entries.join('') + '</div>';
}
const panel = (t, body, tools = '', subtitle = '', cl = '') =>
  '<section class="panel ' +
  cl +
  '"><div class="head"><div><h2>' +
  t +
  '</h2>' +
  (subtitle ? '<small>' + subtitle + '</small>' : '') +
  '</div>' +
  tools +
  '</div>' +
  body +
  '</section>';
const stats = (pairs) =>
  '<div class="stats">' +
  pairs
    .map(
      ([k, v, color]) =>
        '<span>' +
        k +
        ' <b' +
        (color ? ' style="color:' + color + '"' : '') +
        '>' +
        v +
        '</b></span>',
    )
    .join('') +
  '</div>';
const details = (t, html, open = false) =>
  '<details ' +
  (open ? 'open' : '') +
  '><summary>' +
  t +
  icon('down') +
  '</summary><div class="detail">' +
  html +
  '</div></details>';
const math = (txt) => '<div class="formula">' + txt + '</div>';
const grid = (body, c = '') => '<div class="grid ' + c + '">' + body + '</div>';
const metrics = (body, four = false) =>
  '<div class="' + (four ? 'four' : 'metrics') + '">' + body + '</div>';
const metric = (key, val, sub, color) =>
  '<div class="metric"' +
  (color ? ' style="--ink:' + color + '"' : '') +
  '><div class="title">' +
  (color ? '<i class="dot"></i>' : '') +
  key +
  '</div><div class="num">' +
  val +
  '</div><div class="sub">' +
  sub +
  '</div></div>';
const table = (head, body, cl = '') =>
  '<div class="tablewrap"><table class="' +
  cl +
  '"><thead><tr>' +
  head.map((a) => '<th>' + a + '</th>').join('') +
  '</tr></thead><tbody>' +
  body.map((row) => '<tr>' + row.map((e) => '<td>' + e + '</td>').join('') + '</tr>').join('') +
  '</tbody></table></div>';
const goto = (t, text) => '<a class="link" href="#' + t + '">' + text + icon('arrow') + '</a>';
const act = (k, t, cl = 'link') =>
  '<button class="' + cl + '" data-act="' + k + '">' + t + '</button>';
const source = () => (isPath() ? 'Monte Carlo' : p.american ? 'Binomial tree' : 'Black–Scholes');
const hedgeDefaults = { hStrike: 100, hTime: 0.5, hVol: 0.2, hSide: 1, hMultiplier: 100 };
function initialUI() {
  return {
    pay: 'pnl',
    conv: 'tree',
    node: 'both',
    sensitivity: 'price',
    ...hedgeDefaults,
    greek: 'unit',
    start: 0,
    center: 0,
  };
}
let p = { ...E.base },
  ui = initialUI(),
  draft = { ...p, ...hedgeDefaults },
  draftQuote = '',
  inputError = '',
  tab = 'overview',
  b = null,
  t = null,
  m = null,
  risk = null,
  worker = null,
  job = 0,
  quoteJob = 0,
  quoted = '',
  ticker = '',
  apiKey = '',
  warning = '',
  lastKey = '',
  busy = false,
  valid = true,
  treeData = null,
  scenario = null;
// Keep incomplete numeric entries through sidebar rebuilds without sending them to the engines.
const edits = new Map();
const applied = (k) => (k in p ? p : ui)[k];
const changed = (k) => k in draft && (draft[k] !== applied(k) || !!edits.get(k)?.error);
const meta = {
  spot: ['Spot price', 0.001, 1000000, '$'],
  strike: ['Strike price', 0.001, 1000000, '$'],
  time: ['Maturity', 0.0001, 50, 'yr'],
  vol: ['Volatility', 0.0001, 5, '%'],
  rate: ['Risk-free rate', -1, 1, '%'],
  yield: ['Dividend yield', -0.5, 1, '%'],
  premium: ['Market premium', 0, 1e8, '$'],
  width: ['Strike spacing', 0.001, 1e6, '$'],
  barrier: ['Barrier level', 0.001, 1e7, '$'],
  steps: ['Tree steps', 1, 1500, ''],
  paths: ['Paths', 100, 200000, ''],
  dates: ['Time steps', 1, 504, ''],
  seed: ['Seed', 0, 4294967295, ''],
  up: ['Up factor', 0.001, 50, '×'],
  down: ['Down factor', 0.001, 50, '×'],
  contracts: ['Contracts', 1, 100000, ''],
  multiplier: ['Multiplier', 1, 100000, ''],
  hStrike: ['Hedge strike', 0.001, 1e6, '$'],
  hTime: ['Hedge expiry', 0.0001, 50, 'yr'],
  hVol: ['Hedge volatility', 0.0001, 5, '%'],
  hMultiplier: ['Hedge multiplier', 1, 100000, ''],
};
const integer = ['steps', 'paths', 'seed', 'dates', 'contracts', 'multiplier', 'hMultiplier'];
function field(k, custom = '', cl = '') {
  const [label, lo, hi, s] = meta[k],
    scale = s === '%' ? 100 : 1,
    v = draft[k];
  return (
    '<label class="field ' +
    cl +
    '"><b>' +
    (custom || label) +
    '</b><span class="inp"><input type="number" data-field="' +
    k +
    '" id="in-' +
    k +
    '" step="' +
    (integer.includes(k) ? 1 : 'any') +
    '" min="' +
    lo * scale +
    '" max="' +
    hi * scale +
    '" value="' +
    (v === null ? '' : +(v * scale).toFixed(8)) +
    '" ' +
    (k === 'premium' ? 'placeholder="Optional"' : 'required') +
    '>' +
    (s ? '<i>' + s + '</i>' : '') +
    '</span></label>'
  );
}
function seg(k, options, compact = false) {
  const value = (k in draft ? draft : ui)[k];
  return (
    '<div class="seg ' +
    (compact ? 'compact' : '') +
    '" role="group" aria-label="' +
    k +
    '">' +
    options
      .map(
        ([v, t]) =>
          '<button data-set="' +
          k +
          '" data-v="' +
          v +
          '" aria-pressed="' +
          (value === v) +
          '" class="' +
          (value === v ? 'active' : '') +
          '">' +
          t +
          '</button>',
      )
      .join('') +
    '</div>'
  );
}
function select(k, values, label = '') {
  return (
    '<select data-field="' +
    k +
    '" aria-label="' +
    (label || k) +
    '">' +
    Object.entries(values)
      .map(
        ([v, t]) =>
          '<option value="' +
          v +
          '" ' +
          ((k in draft ? draft : ui)[k] === v ? 'selected' : '') +
          '>' +
          t +
          '</option>',
      )
      .join('') +
    '</select>'
  );
}
function group(t, extra = '') {
  return '<div class="section"><span>' + t + '</span>' + extra + '</div>';
}
function inputs(html) {
  return '<div class="inputs">' + html + '</div>';
}
function sidebar() {
  const box = $('#sidebar');
  const exotic = E.exotic(draft),
    width = ['strangle', 'vertical', 'butterfly'].includes(draft.product);
  box.innerHTML =
    '<div class="top"><h2>' +
    icon('inputs') +
    'Pricing inputs</h2>' +
    act('mobile', icon('inputs') + 'Edit inputs ' + icon('down'), 'mobile') +
    act('reset', icon('reset') + 'Reset') +
    '</div><div id="controls">' +
    '<form id="quote" class="market"><input type="text" autocomplete="off" aria-label="Ticker symbol" placeholder="Search ticker" maxlength="20"><button class="button" title="Fetch market data" aria-label="Fetch market data">' +
    icon('search') +
    '</button></form>' +
    '<div class="side-note" id="feed"></div><div class="market-info">' +
    act('keys', apiKey ? 'Manage API key' : 'AAPL demo · API key settings') +
    '</div>' +
    group('Contract', act('atm', 'Set strike to spot')) +
    select('product', names, 'Product') +
    (!['straddle', 'strangle'].includes(draft.product)
      ? seg('side', [
          [1, 'Call'],
          [-1, 'Put'],
        ])
      : '') +
    (draft.product === 'vanilla'
      ? seg('american', [
          [false, 'European'],
          [true, 'American'],
        ])
      : '<div class="side-note">European exercise · ' +
        (exotic ? 'Discrete observations' : 'Shared expiry') +
        '</div>') +
    inputs(
      field('spot') +
        field('strike', width && draft.product !== 'vertical' ? 'Center strike' : '') +
        (width ? field('width', '', 'full') : '') +
        (draft.product === 'barrier'
          ? field('barrier') +
            '<label class="field"><b>Barrier type</b>' +
            select('knock', {
              'up-out': 'Up & out',
              'up-in': 'Up & in',
              'down-out': 'Down & out',
              'down-in': 'Down & in',
            }) +
            '</label>'
          : '') +
        field('time') +
        field('vol') +
        field('rate') +
        field('yield'),
    ) +
    group('Position') +
    seg('position', [
      [1, 'Long'],
      [-1, 'Short'],
    ]) +
    inputs(
      field('contracts') + field('multiplier') + field('premium', 'Entry premium per unit', 'full'),
    ) +
    group('Model settings') +
    inputs(
      (exotic ? '' : field('steps')) +
        (draft.american
          ? ''
          : field('paths') +
            field(
              'dates',
              draft.product === 'asian' ? 'Averaging dates' : exotic ? 'Observations' : 'Time steps',
            ) +
            field('seed')),
    ) +
    (!exotic
      ? '<div class="side-note">Tree calibration</div>' +
        seg('manual', [
          [false, 'CRR'],
          [true, 'Manual u, d'],
        ]) +
        (draft.manual
          ? inputs(field('up') + field('down')) +
            '<p class="side-note">Manual factors apply to each step. Volatility sets the other models.</p>'
          : '')
      : '') +
    (!draft.american
      ? '<div class="side-note">Monte Carlo sampling</div>' +
        seg('paired', [
          [true, 'Antithetic'],
          [false, 'Standard'],
        ])
      : '') +
    '</div>';
  $('[data-act="mobile"]').setAttribute('aria-expanded', String(box.classList.contains('open')));
  $('#quote input').value = ticker;
  $('#feed').textContent = draftQuote;
  $('#quote').onsubmit = lookup;
  for (const [key, edit] of edits) {
    if (!(key in p)) continue;
    const field = $('#in-' + key);
    if (field) field.value = edit.value;
    else if (edit.error) edits.delete(key);
  }
  updateControls();
}
function hasEdits() {
  return draftQuote !== quoted || Object.keys(draft).some(changed);
}
function updateControls() {
  const pending = hasEdits();
  const gridNeeded = tab === 'risk' && !(p.american && p.manual);
  const retry = !valid || (gridNeeded && gridCache?.error);
  $('#pending').hidden = !pending;
  $('#run').disabled = !pending && !retry;
  $('#run').title = pending || retry ? 'Apply pricing inputs' : 'Edit an input to recalculate';
  const label = busy && !pending ? 'Simulating…' : 'Recalculate';
  if ($('#run').textContent !== label) $('#run').innerHTML = icon('run') + label;
  $('#export').disabled = pending || !valid || busy || (gridNeeded && !scenario);
  $('#message').textContent = inputError || warning;
  $('#message').className = inputError || warning ? 'error' : '';
  for (const el of $$('[data-field]'))
    el.classList.toggle('edited', changed(el.dataset.field));
  for (const el of $$('.seg[aria-label]'))
    el.classList.toggle('edited', changed(el.getAttribute('aria-label')));
}
function updateHedgeControls() {
  for (const k of Object.keys(hedgeDefaults)) {
    const input = $('#in-' + k);
    if (input) input.value = edits.get(k)?.value ?? +(draft[k] * (k === 'hVol' ? 100 : 1)).toFixed(8);
  }
  for (const el of $$('[data-set="hSide"]')) {
    const selected = Number(el.dataset.v) === draft.hSide;
    el.classList.toggle('active', selected);
    el.setAttribute('aria-pressed', String(selected));
  }
}
function redraw(playPaths = false) {
  $('#context').textContent =
    (p.american ? 'American' : 'European') +
    ' ' +
    (p.product === 'vanilla' ? title().toLowerCase() : title()) +
    '  ·  ' +
    (p.position > 0 ? 'Long' : 'Short') +
    ' ' +
    num(p.contracts, 0) +
    ' × ' +
    num(p.multiplier, 0);
  $('h1').textContent =
    tab === 'overview'
      ? 'Pricing overview'
      : { risk: 'Sensitivity analysis', hedge: 'Hedge calculator' }[tab] || tabs[tab];
  // Always render the last submitted inputs, even if another edit is in progress.
  C.clear();
  treeData = null;
  scenario = null;
  if (!valid) {
    $('#view').innerHTML = '';
    updateControls();
    return;
  }
  const content = {
    overview,
    tree: treeView,
    mc: monte,
    bs: blackScholes,
    risk: sensitivity,
    hedge: hedging,
  }[tab]();
  $('#view').innerHTML = content;
  C.render();
  if (playPaths && m && (tab === 'mc' || (tab === 'overview' && isPath())))
    C.replay({ automatic: true });
  if (tab === 'hedge') updateHedgeControls();
  updateControls();
  if (treeData) pickNode(treeData.selected);
  if (scenario && $('#surface')) C.surface($('#surface'), ...scenario);
}
function switchTab(initial = false) {
  const k = location.hash.slice(1);
  tab = Object.hasOwn(tabs, k) ? k : 'overview';
  document.querySelectorAll('nav a').forEach((a) => {
    a.classList.toggle('active', a.hash === '#' + tab);
    if (a.classList.contains('active')) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  if (tab === 'tree' && p.steps <= 5) {
    ui.start = 0;
    ui.center = 0;
  }
  if (initial) calculate();
  else redraw(true);
}
function stop() {
  job++;
  if (worker) worker.terminate();
  worker = null;
  busy = false;
}
function rejectDraft(msg) {
  inputError = msg;
  updateControls();
}
function calculate() {
  // Validate the whole submission before changing any applied value or cancelling a job.
  for (const [key, edit] of edits) {
    if (!edit.error) continue;
    if (key in p && $('#controls').offsetWidth === 0) actions.mobile();
    const el = $('#in-' + key);
    if (el) el.focus();
    return rejectDraft(edit.error + (el ? '' : ' Check the Hedging tab.'));
  }
  const next = Object.fromEntries(Object.keys(E.base).map((k) => [k, draft[k]]));
  if (E.legs(next).some((l) => l[1] <= 0))
    return rejectDraft('Every leg needs a positive strike. Reduce strike spacing.');
  if (!next.american && next.paired && next.paths % 2)
    return rejectDraft('Antithetic sampling needs an even number of paths.');
  if (!next.american && next.paths * next.dates > 24000000)
    return rejectDraft('Limit each run to 24 million path steps. Reduce paths or observation count.');
  let nextTree = null, nextBS = null, nextRisk = null, treeWarning = '';
  if (!E.exotic(next)) {
    try {
      nextTree = E.tree(next);
      if (next.american) nextRisk = E.treeRisk(next);
    } catch (e) {
      if (next.american) return rejectDraft(e.message);
      treeWarning = e.message;
    }
    if (!next.american) nextRisk = nextBS = E.bs(next);
  }
  if (next.steps !== p.steps) ui.start = ui.center = 0;
  if (next.american !== p.american || next.product !== p.product) ui.conv = 'tree';
  if (gridCache?.error) gridCache = null;
  for (const key of Object.keys(hedgeDefaults)) ui[key] = draft[key];
  quoted = draftQuote;
  p = next;
  t = nextTree;
  b = nextBS;
  risk = nextRisk;
  inputError = '';
  warning = treeWarning;
  valid = true;
  const key = JSON.stringify([
    p.product,
    p.side,
    p.spot,
    p.strike,
    p.time,
    p.rate,
    p.vol,
    p.yield,
    p.width,
    p.barrier,
    p.knock,
    p.seed,
    p.paths,
    p.dates,
    p.paired,
  ]);
  const run = !p.american && (key !== lastKey || (!busy && !m));
  if (p.american || run) {
    stop();
    m = null;
  }
  if (run) {
    const my = job;
    lastKey = key;
    busy = true;
    const done = (data) => {
      if (my !== job) return;
      stop();
      if (data.error) {
        valid = false;
        warning = data.error;
      } else {
        m = data.result;
      }
      // Other views do not display Monte Carlo results. Preserve their focus and charts.
      if (!valid || tab === 'mc' || tab === 'overview') redraw(true);
      else updateControls();
    };
    if (location.protocol === 'file:') {
      setTimeout(() => {
        if (my === job)
          try {
            done({ result: E.mc(next) });
          } catch (e) {
            done({ error: e.message });
          }
      }, 20);
    } else {
      worker = new Worker('js/simulation.js?v=4');
      worker.onmessage = (e) => done(e.data);
      worker.onerror = () =>
        done({ error: 'Simulation worker failed to load. Reload the page and try again.' });
      worker.postMessage(p);
    }
  }
  redraw();
}
const price = () => risk?.price ?? m?.price;
const entry = () => p.premium ?? price();
function posStats() {
  return stats([
    ['Position value', cash(units() * price(), 2)],
    ['Entry premium', cash(entry())],
    ['Units', num(units(), 0)],
  ]);
}
const greekNames = {
  delta: ['Δ', 'Delta', 'Per $1 spot change'],
  gamma: ['Γ', 'Gamma', 'Delta change per $1'],
  vega: ['ν', 'Vega', 'Per volatility point'],
  theta: ['Θ', 'Theta', 'Per calendar day'],
  rho: ['ρ', 'Rho', 'Per rate point'],
};
function greeks() {
  if (!risk) return '';
  const factor = ui.greek === 'unit' ? 1 : units();
  return panel(
    'Greeks',
    '<div class="greeks">' +
      Object.entries(greekNames)
        .map(
          ([k, [sym, name, what]]) =>
            '<div class="greek"><label><span class="sym">' +
            sym +
            '</span>' +
            name +
            '</label><div class="value">' +
            (risk[k] == null ? '—' : num(factor * risk[k])) +
            '</div><small>' +
            what +
            '</small></div>',
        )
        .join('') +
      '</div>' +
      (p.american
        ? '<p class="muted">Tree estimates use the first two levels. Gamma needs at least two steps. Other sensitivities are available for European contracts.</p>'
        : ''),
    seg(
      'greek',
      [
        ['unit', 'Per unit'],
        ['position', 'Position'],
      ],
      true,
    ),
  );
}
function legsPanel(treePrices = false) {
  if (!strategy()) return '';
  const parts = treePrices ? E.treeLegs(p) : b.parts;
  return panel(
    'Strategy legs',
    table(
      ['Side', 'Option', 'Strike', 'Unit price', 'Net value'],
      parts.map((l) => [
        (l.n > 0 ? 'Buy ' : 'Sell ') + Math.abs(l.n),
        type(l.s),
        cash(l.k, 2),
        cash(l.price),
        cash(l.n * l.price),
      ]),
    ) + '<p>Legs describe one long package. A short position reverses each leg.</p>',
    '',
    treePrices ? 'Binomial tree · Same steps and factors as the lattice' : 'Black–Scholes',
  );
}
function payoffChart() {
  const pnl = ui.pay === 'pnl',
    base = entry(),
    ls = L(),
    u = units(),
    ks = ls.map((x) => x[1]);
  const span = Math.max(
    p.spot * 0.18,
    Math.min(p.spot * 1.5, p.vol * Math.sqrt(p.time) * p.spot * 1.85),
    ...ks.map((k) => Math.abs(k - p.spot) * 1.6),
    Math.min(2 * base, p.spot * 1.5),
  );
  const lo = Math.max(0, p.spot - span),
    hi = p.spot + span;
  const xs = [...new Set([...axis(lo, hi, 160), ...ks, p.spot])].sort((a, b) => a - b);
  const expiry = xs.map((x) => [x, (E.payoff(ls, x) - (pnl ? base : 0)) * u]);
  let ss = [
    series(pnl ? 'P&L at expiry' : 'Payoff at expiry', mint, expiry, {
      fill: true,
      negativeColor: coral,
    }),
  ];
  if (b)
    ss.push(
      series(
        pnl ? 'P&L today' : 'Value today',
        benchmark,
        xs.map((x) => [x, (E.bs({ ...p, spot: Math.max(1e-8, x) }).price - (pnl ? base : 0)) * u]),
        { dash: true, width: 1.9 },
      ),
    );
  const roots = [];
  const corners = [0, ...new Set(ks.sort((a, b) => a - b)), Math.max(...ks) + base + 1];
  for (let i = 1; i < corners.length; i++) {
    let x = corners[i - 1],
      y = corners[i],
      a = E.payoff(ls, x) - base,
      c = E.payoff(ls, y) - base;
    if (a !== c && a * c <= 0) roots.push(cash(x - (a * (y - x)) / (c - a), 2));
  }
  const what = p.american ? 'Assumes the position is held to expiry. ' : '';
  return panel(
    'Payoff profile',
    legend(ss) +
      chart(ss, { zero: true, x: 'Underlying ($)', markers: [[p.spot, 'Spot', blue]] }) +
      stats([
        ['Break-even', [...new Set(roots)].join(' / ') || '—'],
        ['Spot', cash(p.spot, 2)],
        ['Position value', cash(price() * u, 2)],
      ]),
    seg(
      'pay',
      [
        ['pnl', 'P&L'],
        ['gross', 'Payoff'],
      ],
      true,
    ),
    what + (pnl ? 'P&L' : 'Payoff') + ' by underlying price (USD)',
  );
}
function convergencePanel() {
  const sim = ui.conv === 'mc' || !t;
  if (!sim && p.manual)
    return panel(
      'Tree calibration',
      '<p>Manual multipliers apply to one specific time step. Changing the number of steps changes the model.</p>' +
        act('crr', 'Show CRR convergence', 'button'),
    );
  const pts = sim ? m?.trace : E.convergence(p);
  if (!pts) return panel('Convergence', '<p>Simulating paths…</p>');
  const modelColor = sim ? simulation : binomial;
  const ss = [
    series(sim ? 'Monte Carlo' : 'Binomial', modelColor, pts, { points: !sim, fill: !sim }),
  ];
  if (b)
    ss.push(
      series(
        'Black–Scholes',
        benchmark,
        [
          [pts[0][0], b.price],
          [pts.at(-1)[0], b.price],
        ],
        { dash: true, width: 1.8 },
      ),
    );
  return panel(
    'Convergence',
    legend(ss) +
      chart(ss, { x: sim ? 'Paths' : 'Steps' }) +
      stats([
        [sim ? 'Paths' : 'Steps', num(sim ? p.paths : p.steps, 0)],
        b
          ? ['Difference', signed(pts.at(-1)[1] - b.price), modelColor]
          : ['Estimate', cash(pts.at(-1)[1]), modelColor],
      ]),
    t && !p.american
      ? seg(
          'conv',
          [
            ['tree', 'Tree'],
            ['mc', 'Monte Carlo'],
          ],
          true,
        )
      : '',
    'Unit price (USD) by ' + (sim ? 'path count' : 'step count'),
  );
}
function overview() {
  if (isPath()) return monte(true);
  const diff = (model) =>
    model ? '<strong>' + signed(model.price - b.price) + '</strong> vs. benchmark' : 'Calculating…';
  const cards = p.american
    ? metrics(
        metric(
          'American value',
          cash(t.price),
          'Binomial · ' + num(p.steps, 0) + ' steps',
          binomial,
        ) +
          metric(
            'European value',
            cash(E.tree({ ...p, american: false }).price),
            'Same tree, expiry exercise only',
            gold,
          ) +
          metric(
            'Early exercise premium',
            cash(t.price - E.tree({ ...p, american: false }).price),
            'American minus European',
            mint,
          ),
      )
    : metrics(
        metric('Black–Scholes', cash(b.price), 'Benchmark price per unit', benchmark) +
          metric(
            'Binomial tree',
            cash(t?.price),
            t ? num(p.steps, 0) + ' steps · ' + diff(t) : 'Check tree calibration',
            binomial,
          ) +
          metric(
            'Monte Carlo',
            cash(m?.price),
            m ? num(p.paths, 0) + ' paths · ' + diff(m) : 'Simulating…',
            simulation,
          ),
      );
  return (
    cards +
    grid(payoffChart() + convergencePanel(), 'wide') +
    greeks() +
    legsPanel() +
    details(
      'Position and model assumptions',
      math(
        'Units = ' +
          p.position +
          ' × ' +
          p.contracts +
          ' × ' +
          p.multiplier +
          ' = ' +
          units() +
          '\nPosition value = ' +
          units() +
          ' × ' +
          cash(price(), 6) +
          ' ≈ ' +
          cash(price() * units(), 2) +
          '\nExpiry P&L = units × (payoff − ' +
          cash(entry()) +
          ')',
      ) +
        '<p>Unit values use the long payoff. ' +
        source() +
        ' sets the entry price unless you supply a premium. P&L excludes financing, fees and prior exercise. When shown, the dashed curve uses today’s model price at each spot, holding time and volatility fixed.</p>' +
        '<p>Use the model tabs for substituted pricing formulas, node replication, simulation intervals and implied volatility.</p>',
    )
  );
}
function unavailable(kind) {
  return panel(
    kind,
    '<p>' +
      (p.american
        ? 'Early exercise is priced by backward induction in the binomial tree.'
        : 'This path-dependent contract is priced using Monte Carlo with discrete observations.') +
      '</p><div class="inline">' +
      goto(p.american ? 'tree' : 'mc', 'View applicable model') +
      act('vanilla', 'Switch to European vanilla', 'button') +
      '</div>',
  );
}
function treeView() {
  if (isPath()) return unavailable('Binomial tree');
  if (!t)
    return panel(
      'Invalid lattice',
      '<p>Adjust the factors or step count in Pricing inputs.</p>' +
        act('crr', 'Use CRR factors', 'button'),
    );
  const { steps: n } = p,
    first = Math.min(ui.start, Math.max(0, n - 5)),
    last = Math.min(first + 5, n);
  const center = Math.min(first, ui.center),
    data = E.tree(p, n, last - first, first);
  const count = last - first + 1,
    dx = 161,
    dy = 83,
    W = Math.max(300, (count - 1) * dx + 166),
    H = 69 + (last - first + 1) * dy;
  const xy = (i, j) => [83 + (i - first) * dx, H / 2 + 15 + (j - center - (i - first) / 2) * dy];
  let links = '',
    boxes = '';
  for (let i = first; i <= last; i++) {
    links +=
      '<text x="' +
      xy(i, 0)[0] +
      '" y="26" text-anchor="middle" font-size="12" fill="#bdbdbd">Step ' +
      i +
      '</text>';
    for (let j = center; j <= center + i - first; j++) {
      const item = data.rows[i][j],
        [x, y] = xy(i, j);
      if (i < last)
        for (const child of [j, j + 1]) {
          const [a, c] = xy(i + 1, child);
          links +=
            '<path d="M' +
            (x + 55) +
            ' ' +
            y +
            'L' +
            (a - 55) +
            ' ' +
            c +
            '" stroke="#505050" stroke-width="1.5"/>';
        }
      boxes +=
        '<g class="node' +
        (item.exercise ? ' early' : '') +
        '" tabindex="0" role="button" aria-label="Step ' +
        i +
        ', ' +
        j +
        ' down moves' +
        (item.exercise ? ', exercise early' : '') +
        '" data-node="' +
        i +
        ',' +
        j +
        '" transform="translate(' +
        x +
        ' ' +
        y +
        ')"><rect class="ring" x="-62" y="-34" width="124" height="68" rx="12"/><rect class="body" x="-58" y="-30" width="116" height="60" rx="8"/><g text-anchor="middle" font-size="14">' +
        (ui.node === 'option'
          ? ''
          : '<text y="' +
            (ui.node === 'both' ? -4 : 5) +
            '" class="stock">' +
            cash(item.x, 2) +
            '</text>') +
        (ui.node === 'stock'
          ? ''
          : '<text y="' +
            (ui.node === 'both' ? 17 : 5) +
            '" class="option">' +
            cash(item.value, 3) +
            '</text>') +
        '</g></g>';
    }
  }
  treeData = { ...data, selected: first + ',' + center };
  const nav =
    n <= 5
      ? ''
      : '<div class="inline">' +
        act('earlier', icon('back') + 'Earlier', 'button small') +
        '<label>Start <input type="number" id="start" min="0" max="' +
        (n - 5) +
        '" value="' +
        first +
        '"></label><label>Down moves <input type="number" id="center" min="0" max="' +
        first +
        '" value="' +
        center +
        '"></label>' +
        act('later', 'Later' + icon('arrow'), 'button small') +
        '</div>';
  return (
    metrics(
      metric(
        'Tree value',
        cash(t.price),
        num(n, 0) + ' steps · ' + (p.manual ? 'Manual' : 'CRR'),
        binomial,
      ) +
        metric('Risk-neutral up', pct(t.prob), 'Down ' + pct(1 - t.prob)) +
        metric('Root delta', num(t.root.exercise ? p.side : t.root.delta), 'Shares per unit'),
    ) +
    panel(
      'Price lattice',
      '<div class="treebox"><svg width="' +
        W +
        '" height="' +
        H +
        '">' +
        links +
        boxes +
        '</svg></div>' +
        stats([
          ['Up factor', num(t.u, 6)],
          ['Down factor', num(t.d, 6)],
          ['Δt', num(t.dt, 6) + ' yr'],
          ['Discount', num(t.disc, 6)],
        ]),
      seg(
        'node',
        [
          ['both', 'Both'],
          ['stock', 'Stock'],
          ['option', 'Option'],
        ],
        true,
      ),
      'Select a node for details' +
        (ui.node === 'both' ? ' · Stock above option value' : '') +
        (p.american ? ' · Green nodes show early exercise' : ''),
    ) +
    (nav
      ? '<div class="inline window-controls">' +
        nav +
        '<small>Five-step window of the full ' +
        n +
        '-step tree</small></div>'
      : '') +
    '<div id="node-detail"></div>' +
    details(
      'Calibration & risk-neutral probability',
      math(
        'Δt = T / n = ' +
          p.time +
          ' / ' +
          n +
          ' = ' +
          num(t.dt, 7) +
          '\n' +
          (p.manual
            ? 'User-specified u and d'
            : 'u = exp(σ√Δt) = ' + num(t.u, 7) + '      d = 1 / u = ' + num(t.d, 7)) +
          '\np = [exp((r − q)Δt) − d] / (u − d)\n  = [' +
          num(Math.exp((p.rate - p.yield) * t.dt), 7) +
          ' − ' +
          num(t.d, 7) +
          '] / (' +
          num(t.u, 7) +
          ' − ' +
          num(t.d, 7) +
          ') = ' +
          num(t.prob, 7),
      ),
    ) +
    legsPanel(true)
  );
}
function pickNode(key) {
  const [i, j] = key.split(',').map(Number);
  const item = treeData.rows[i][j],
    { x, value, hold, immediate, delta, bond, exercise, end, upper, lower } = item;
  $$('.node').forEach((node) => {
    node.setAttribute('aria-pressed', String(node.dataset.node === key));
  });
  let out = stats([
    ['Stock', cash(x)],
    ['Option', cash(value)],
    ['Immediate payoff', cash(immediate)],
    ['Continuation', cash(hold)],
  ]);
  out += math(
    'S = S₀ × u^' +
      (i - j) +
      ' × d^' +
      j +
      ' = ' +
      cash(x, 6) +
      '\nPayoff = ' +
      L()
        .map(
          ([s, k, n]) =>
            n + ' × max(' + (s === 1 ? num(x, 4) + ' − ' + k : k + ' − ' + num(x, 4)) + ', 0)',
        )
        .join(' + ') +
      ' = ' +
      cash(immediate),
  );
  if (!end)
    out +=
      math(
        'Hold = exp(−rΔt) × [pVᵤ + (1 − p)Vᵈ]\n     = ' +
          num(t.disc, 6) +
          ' × [' +
          num(t.prob, 6) +
          ' × ' +
          num(upper, 6) +
          ' + ' +
          num(1 - t.prob, 6) +
          ' × ' +
          num(lower, 6) +
          '] = ' +
          cash(hold, 6) +
          (p.american
            ? '\nValue = max(' + num(immediate, 6) + ', ' + num(hold, 6) + ') = ' + cash(value, 6)
            : ''),
      ) +
      '<h3>Replicating the continuation value</h3>' +
      math(
        'Δ = exp(−qΔt) × (Vᵤ − Vᵈ) / [S(u − d)] = ' +
          num(delta, 6) +
          ' shares\nB = exp(−rΔt) × (uVᵈ − dVᵤ) / (u − d) = ' +
          cash(bond, 6) +
          '\nΔS + B = ' +
          num(delta, 6) +
          ' × ' +
          num(x, 4) +
          ' + (' +
          num(bond, 6) +
          ') ≈ ' +
          cash(hold, 6),
      );
  $('#node-detail').innerHTML = panel(
    'Step ' + i + ' · ' + (i - j) + ' up, ' + j + ' down',
    out,
    '<b class="emphasis' +
      (exercise ? ' early' : '') +
      '">' +
      (end ? 'Maturity' : exercise ? 'Exercise early' : 'Continue') +
      '</b>',
  );
}
function monte(summary = false) {
  if (p.american) return unavailable('Monte Carlo');
  if (!m)
    return panel(
      'Simulating ' + num(p.paths, 0) + ' paths',
      '<p>Generating risk-neutral paths in the browser…</p>',
    );
  const obs =
    {
      asian:
        'Arithmetic mean over ' +
        p.dates +
        ' equally spaced dates after today, including maturity.',
      lookback: 'Fixed strike. Calls use the maximum and puts the minimum, including today.',
      barrier:
        'Zero rebate · ' +
        p.knock +
        ' at ' +
        cash(p.barrier, 2) +
        ' · Observed today and at each step.',
    }[p.product] || 'Risk-neutral simulation · ' + p.dates + ' steps';
  const pathColors = [simulation, blue, mint, gold];
  const lines = m.sample.map((a, i) =>
    series(
      'Path ' + (i + 1),
      pathColors[i % pathColors.length],
      a.map((v, j) => [j, v]),
      { width: i < 2 ? 2 : 1.25, opacity: i < 2 ? 0.96 : 0.41, silent: i >= 4 },
    ),
  );
  if (p.product === 'barrier')
    lines.push(
      series(
        'Barrier',
        coral,
        [
          [0, p.barrier],
          [p.dates, p.barrier],
        ],
        { dash: true },
      ),
    );
  const pathPanel = panel(
    'Simulated paths',
    legend([
      {
        name: num(m.sample.length, 0) + ' sample paths',
        swatch: 'linear-gradient(to right,' + pathColors.join(',') + ')',
      },
      ...(p.product === 'barrier' ? [lines.at(-1)] : []),
    ]) +
      chart(lines, { x: 'Step', animate: true }) +
      posStats(),
    act('replay', icon('play') + 'Replay', 'button small'),
    obs,
  );
  const ss = [series('Running price', simulation, m.trace, { fill: true })];
  if (b)
    ss.push(
      series(
        'Black–Scholes',
        benchmark,
        [
          [m.trace[0][0], b.price],
          [p.paths, b.price],
        ],
        { dash: true },
      ),
    );
  const convergence = panel(
    'Estimate convergence',
    legend(ss) +
      chart(ss, { x: 'Paths' }) +
      stats([
        ['Positive payoffs', pct(m.positive / p.paths)],
        ['Seed', p.seed],
      ]),
    '',
    'Unit price (USD) by path count',
  );
  const dist = (data, title, color) =>
    panel(
      title,
      chart([series('Count', color, data)], {
        x: 'USD · bin midpoint',
        bars: true,
        zero: true,
        height: 214,
      }),
      '',
      'Number of paths per price interval',
    );
  const sd = m.se === 0 ? 'No variation observed. Increase sampling.' : 'Sampling uncertainty only';
  return (
    metrics(
      metric(
        'Monte Carlo',
        cash(m.price),
        num(p.paths, 0) + ' paths · ' + (p.paired ? 'Antithetic' : 'Standard'),
        simulation,
      ) +
        metric(
          'Standard error',
          cash(m.se),
          num(m.k, 0) + ' independent ' + (p.paired ? 'pairs' : 'paths'),
        ) +
        metric(
          '95% confidence interval',
          m.se === 0 ? '—' : num(m.lo, 3) + ' – ' + num(m.hi, 3),
          sd,
        ),
    ) +
    grid(pathPanel + convergence, 'wide') +
    grid(
      dist(m.terminal, 'Terminal stock prices', blue) + dist(m.pay, 'Payoff distribution', mint),
    ) +
    details(
      'Path generation & confidence interval',
      '<p>' +
        obs +
        '</p>' +
        math(
          'Sᵢ₊₁ = Sᵢ exp[(r − q − σ²/2)Δt + σ√Δt Zᵢ]\nΔt = ' +
            p.time +
            ' / ' +
            p.dates +
            ' = ' +
            num(p.time / p.dates, 7) +
            ' yr\nS₁ = ' +
            p.spot +
            ' × exp(' +
            num(((p.rate - p.yield - (p.vol * p.vol) / 2) * p.time) / p.dates, 7) +
            ' + ' +
            num(p.vol * Math.sqrt(p.time / p.dates), 7) +
            ' Z₁)\nV = exp(−rT) × mean(payoff) = ' +
            cash(m.price, 6) +
            '\nSE = sample SD / √' +
            m.k +
            ' = ' +
            num(m.se, 6) +
            (m.se ? '\n95% interval ≈ ' + num(m.price, 6) + ' ± 1.96 × ' + num(m.se, 6) : ''),
        ) +
        '<p>Antithetic sampling averages paths generated by Z and −Z before computing the standard error. The interval describes sampling uncertainty only. A rare payoff may be missed entirely. Replay animates the same 36 sample paths. Hover after playback to inspect four of them. For new paths, change Seed and select Recalculate.</p>',
    ) +
    (summary
      ? details(
          'Contract & estimator',
          '<p>Exercise occurs at maturity. Payoff depends on the path, so the terminal spot alone cannot determine P&L. Adjust observations and paths in Pricing inputs to examine sensitivity.</p>',
        )
      : '')
  );
}

function greekChart() {
  const k = ui.sensitivity,
    seriesName = k === 'price' ? 'Option value' : greekNames[k][1];
  const span = Math.min(0.85, Math.max(0.3, Math.abs(p.strike / p.spot - 1) * 1.3));
  const xs = axis(
    Math.max(0.00001, Math.min(p.strike * 0.8, p.spot * (1 - span))),
    Math.max(p.strike * 1.2, p.spot * (1 + span)),
    100,
  );
  const ss = [
    series(
      seriesName,
      benchmark,
      xs.map((spot) => [spot, E.bs({ ...p, spot })[k]]),
      { fill: true },
    ),
  ];
  return panel(
    seriesName + ' vs. spot',
    chart(ss, { x: 'Spot', markers: [[p.spot, 'Spot', blue]] }),
    select('sensitivity', {
      price: 'Price',
      delta: 'Delta',
      gamma: 'Gamma',
      vega: 'Vega',
      theta: 'Theta',
      rho: 'Rho',
    }),
    'Per long unit · Other inputs held constant',
  );
}
function blackScholes() {
  if (!b) return unavailable('Black–Scholes');
  const A = E.bsLeg(p, 1, p.strike),
    P = E.bsLeg(p, -1, p.strike),
    l = b.parts[0];
  const implied = E.iv(p, p.premium),
    intr = E.payoff(L(), p.spot),
    D = Math.exp(-p.yield * p.time),
    B = Math.exp(-p.rate * p.time);
  const ivNote =
    p.premium === null
      ? 'Enter an observed option premium in Pricing inputs.'
      : implied === null
        ? 'No positive IV within the solver range (up to 1,000%).'
        : 'Volatility that reproduces the entered premium.';
  const debug = b.parts
    .map((x, i) =>
      math(
        'Leg ' +
          (i + 1) +
          ' · ' +
          x.n +
          ' × ' +
          type(x.s) +
          ' at ' +
          x.k +
          '\nd₁ = [ln(S/K) + (r − q + σ²/2)T] / (σ√T)\n   = [ln(' +
          p.spot +
          '/' +
          x.k +
          ') + (' +
          p.rate +
          ' − ' +
          p.yield +
          ' + ' +
          p.vol +
          '²/2) × ' +
          p.time +
          '] / (' +
          p.vol +
          '√' +
          p.time +
          ') = ' +
          num(x.d1, 6) +
          '\nd₂ = d₁ − σ√T = ' +
          num(x.d2, 6) +
          '\nN(d₁) = ' +
          num(E.N(x.d1), 6) +
          '   N(d₂) = ' +
          num(E.N(x.d2), 6) +
          '\n' +
          (x.s === 1
            ? 'C = S exp(−qT) N(d₁) − K exp(−rT) N(d₂)'
            : 'P = K exp(−rT) N(−d₂) − S exp(−qT) N(−d₁)') +
          '\n  = ' +
          (x.s === 1
            ? num(p.spot * D, 6) +
              ' × ' +
              num(E.N(x.d1), 6) +
              ' − ' +
              num(x.k * B, 6) +
              ' × ' +
              num(x.itm, 6)
            : num(x.k * B, 6) +
              ' × ' +
              num(x.itm, 6) +
              ' − ' +
              num(p.spot * D, 6) +
              ' × ' +
              num(E.N(-x.d1), 6)) +
          ' = ' +
          cash(x.price, 6),
      ),
    )
    .join('');
  return (
    metrics(
      metric('Model value', cash(b.price), title() + ' · per unit', benchmark) +
        metric('Intrinsic value', cash(intr), 'At current spot', blue) +
        metric('Time value', cash(b.price - intr), 'Price less intrinsic value', mint),
    ) +
    greeks() +
    legsPanel() +
    grid(
      greekChart() +
        panel(
          'Pricing inputs & outputs',
          (strategy()
            ? '<p>Leg-specific values appear in the expanded calculations below.</p>'
            : table(
                ['Variable', 'Value'],
                [
                  ['d₁', num(l.d1, 6)],
                  ['d₂', num(l.d2, 6)],
                  ['N(d₁)', num(E.N(l.d1), 6)],
                  ['N(d₂)', num(E.N(l.d2), 6)],
                  ['Risk-neutral ITM', pct(l.itm)],
                  ['Implied volatility', implied === null ? '—' : pct(implied, 3)],
                ],
              ) +
              '<p class="muted">' +
              ivNote +
              '</p>') + posStats(),
        ),
      'wide',
    ) +
    details(
      'Black–Scholes calculations',
      debug +
        math(
          'Net option price = ' +
            b.parts.map((x) => x.n + ' × ' + num(x.price, 6)).join(' + ') +
            ' = ' +
            cash(b.price, 6),
        ),
      true,
    ) +
    details(
      'Put–call parity at strike ' + cash(p.strike, 2),
      math(
        'C − P = S exp(−qT) − K exp(−rT)\n' +
          num(A.price, 6) +
          ' − ' +
          num(P.price, 6) +
          ' = ' +
          num(p.spot * D, 6) +
          ' − ' +
          num(p.strike * B, 6) +
          '\nResidual = ' +
          num(A.price - P.price - p.spot * D + p.strike * B, 8),
      ) +
        '<p>This is a model consistency check at the input strike. Implied volatility uses bisection on the entered premium for a single vanilla option.</p>',
    ) +
    details(
      'Greek formulas and units',
      b.parts
        .map((x) =>
          math(
            'K = ' +
              x.k +
              '    s = ' +
              x.s +
              ' (call +1, put −1)\nD = exp(−qT) = ' +
              num(D, 6) +
              '    B = exp(−rT) = ' +
              num(B, 6) +
              '\nΔ = sD N(sd₁) = ' +
              num(x.delta, 6) +
              '\nΓ = D φ(d₁)/(Sσ√T) = ' +
              num(x.gamma, 6) +
              '\nVega = SD φ(d₁)√T / 100 = ' +
              num(x.vega, 6) +
              '\nΘ = [−SD φ(d₁)σ/(2√T) + qSΔ − srKB N(sd₂)] / 365 = ' +
              num(x.theta, 6) +
              '\nρ = sKTB N(sd₂) / 100 = ' +
              num(x.rho, 6),
          ),
        )
        .join(''),
    )
  );
}
// The main simulation and the sensitivity grid can finish in either order.
let gridCache = null;
function getGrid() {
  const { position, contracts, multiplier, premium, ...inputs } = p;
  const key = JSON.stringify(inputs);
  if (gridCache?.key === key) return gridCache;
  gridCache?.worker?.terminate();
  const request = { key };
  gridCache = request;
  if (location.protocol === 'file:' || (!p.american && !isPath())) {
    try {
      request.result = Scenarios.grid(inputs);
    } catch (e) {
      request.error = e.message;
    }
  } else {
    const task = new Worker('js/simulation.js?v=4');
    request.worker = task;
    const finish = ({ result, error }) => {
      task.terminate();
      if (gridCache !== request) return;
      request.worker = null;
      request.result = result;
      request.error = error;
      if (tab === 'risk' && valid) redraw();
    };
    task.onmessage = (event) => finish(event.data);
    task.onerror = () => finish({ error: true });
    task.postMessage({ type: 'grid', inputs });
  }
  return request;
}

function sensitivity() {
  if (p.american && p.manual)
    return panel(
      'Sensitivity analysis',
      '<p>Manual multipliers do not respond to volatility changes. Switch to a volatility-calibrated tree.</p>' +
        act('crr', 'Use CRR factors', 'button'),
    );
  const { result, error } = getGrid();
  if (!result) {
    $('#export').disabled = true;
    return panel(
      'Scenario grid',
      error
        ? '<p>Could not calculate scenarios. Check the inputs and select Recalculate to retry.</p>'
        : '<p role="status">Calculating prices across spot and volatility…</p>',
    );
  }
  const { xs, vs, matrix, errors, paths, steps } = result;
  const n = xs.length - 1,
    mid = n / 2,
    data = matrix.flat().filter(Number.isFinite),
    lo = Math.min(...data),
    hi = Math.max(...data),
    partial = data.length !== xs.length * vs.length;
  scenario = [xs, vs, matrix];
  const sub =
    (errors
      ? 'Monte Carlo · ' + num(paths, 0) + ' shared paths per cell'
      : p.american
        ? 'American CRR · ' + num(steps, 0) + ' steps'
        : 'Black–Scholes') + ' · USD per long unit';
  const indices = Array.from({ length: 6 }, (_, i) => (i * n) / 5);
  indices.splice(3, 0, mid);
  let heat =
    '<div class="tablewrap"><table class="heat"><thead><tr><th>Vol / Spot</th>' +
    indices.map((i) => '<th>' + cash(xs[i], 2) + '</th>').join('') +
    '</tr></thead><tbody>';
  for (const j of [...indices].reverse()) {
    heat +=
      '<tr><td>' +
      pct(vs[j], 1) +
      '</td>' +
      indices
        .map((i) => {
          const v = matrix[j][i];
          if (!Number.isFinite(v))
            return '<td title="Outside the valid tree range" aria-label="Unavailable">—</td>';
          const { fill, text } = C.shade((v - lo) / (hi - lo || 1));
          return (
            '<td class="' +
            (i === mid && j === mid ? 'center' : '') +
            '" style="background:' +
            fill +
            ';color:' +
            text +
            '">' +
            num(v, 3) +
            '</td>'
          );
        })
        .join('') +
      '</tr>';
  }
  heat += '</tbody></table></div>';
  return (
    panel(
      'Price heatmap',
      heat +
        (errors
          ? '<p>Common random numbers across cells. Center standard error ' +
            cash(errors[mid][mid]) +
            '. Maximum standard error ' +
            cash(Math.max(...errors.flat())) +
            '. Estimates use up to 3,000 paths to keep the grid responsive. Small samples may miss rare events.</p>'
          : '') +
        (p.american && steps !== p.steps
          ? '<p>The grid uses ' + num(steps, 0) + ' steps. The main tree uses ' +
            num(p.steps, 0) + '. The grid normally uses at most 120 steps and adds more when needed for valid probabilities.</p>'
          : '') +
        (partial
          ? '<p>Gaps mark scenarios outside the valid tree range. The grid supports up to 1,500 steps. Try a shorter maturity or adjust volatility.</p>'
          : '') +
        stats([
          ['Grid minimum', cash(lo)],
          ['Center', cash(matrix[mid][mid])],
          ['Grid maximum', cash(hi)],
        ]),
      '',
      sub + ' · Outlined cell shows current inputs',
    ) +
    panel(
      'Price surface',
      (matrix.some((row, j) => j && row.some((v, i) => Number.isFinite(v) && Number.isFinite(matrix[j - 1][i])))
        ? '<div id="surface" tabindex="0" class="surface"></div>'
        : '<p>The surface needs at least two adjacent valid rows. See the heatmap for available prices.</p>') +
        stats([
          ['Spot', cash(xs[0], 2) + ' – ' + cash(xs[n], 2)],
          ['Volatility', pct(vs[0]) + ' – ' + pct(vs[n])],
        ]),
      '<small>Drag to rotate · Hover for values</small>',
      sub + ' · Blue to gold shows low to high prices',
    ) +
    (b ? greekChart() : '')
  );
}
function hedging() {
  if (!risk)
    return panel(
      'Path-dependent risk',
      '<p>Hedge ratios here use analytical Greeks or tree replication. For path-dependent payoffs, use the simulation grid to compare changes in spot and volatility. Gamma estimates can be unstable near a barrier.</p><div class="inline">' +
        goto('risk', 'View simulation grid') +
        act('vanilla', 'Switch to European vanilla', 'button') +
        '</div>',
    );
  const H = {
    ...p,
    american: false,
    product: 'vanilla',
    side: ui.hSide,
    strike: ui.hStrike,
    time: ui.hTime,
    vol: ui.hVol,
  };
  const h = E.bs(H),
    mult = ui.hMultiplier,
    book = E.hedge(risk, units(), h, mult);
  const can = book.lots !== null && risk.gamma !== null;
  const action = (x, unit) =>
    Math.abs(x) < 1e-9 ? 'No trade' : (x > 0 ? 'Buy ' : 'Sell ') + num(Math.abs(x), 3) + ' ' + unit;
  const moves = axis(-10, 10, 60);
  const change = (dx) => book.delta * dx + 0.5 * book.gamma * dx * dx;
  const lines = [
    series(
      'Unhedged',
      coral,
      moves.map((x) => [x, change((x * p.spot) / 100)]),
    ),
  ];
  if (risk.gamma !== null)
    lines.push(
      series(
        'Delta hedged',
        blue,
        moves.map((x) => [x, 0.5 * book.gamma * ((x * p.spot) / 100) ** 2]),
        { dash: 'dot' },
      ),
    );
  if (can)
    lines.push(
      series(
        'Delta–gamma hedged',
        mint,
        [
          [-10, 0],
          [10, 0],
        ],
        { dash: true },
      ),
    );
  return (
    metrics(
      metric('Position delta', num(book.delta, 3), 'Share equivalents') +
        metric(
          'Position gamma',
          risk.gamma === null ? '—' : num(book.gamma, 4),
          'Delta change per $1',
        ) +
        metric('Delta-only hedge', signed(-book.delta, 3), 'Shares · positive means buy', blue),
    ) +
    panel(
      'Hedge instrument',
      '<div class="layout">' +
        field('hStrike') +
        field('hTime') +
        field('hVol') +
        field('hMultiplier') +
        '</div>' +
        stats([
          ['Hedge value', cash(h.price)],
          ['Delta', num(h.delta, 6)],
          ['Gamma', num(h.gamma, 6)],
        ]),
      seg(
        'hSide',
        [
          [1, 'Call'],
          [-1, 'Put'],
        ],
        true,
      ),
      'European option on the same underlying',
    ) +
    panel(
      'Delta–gamma hedge',
      can
        ? '<p><strong class="emphasis">' +
            action(book.lots, 'hedge contracts') +
            '</strong> and <strong class="emphasis">' +
            action(book.stock, 'shares').toLowerCase() +
            '</strong> against the original position.</p>' +
            math(
              'Contracts = −Γbook / (Γhedge × multiplier)\n          = −(' +
                num(book.gamma, 6) +
                ') / (' +
                num(h.gamma, 7) +
                ' × ' +
                mult +
                ') = ' +
                num(book.lots, 5) +
                '\nShares = −(Δbook + contracts × multiplier × Δhedge)\n       = −(' +
                num(book.delta, 5) +
                ' + ' +
                num(book.lots, 5) +
                ' × ' +
                mult +
                ' × ' +
                num(h.delta, 5) +
                ') ≈ ' +
                num(book.stock, 5),
            ) +
            stats([
              ['Nearest whole contracts', num(Math.round(book.lots), 0)],
              ['Rebalanced shares', num(-book.delta - Math.round(book.lots) * mult * h.delta, 3)],
              ['Remaining gamma', num(book.gamma + Math.round(book.lots) * mult * h.gamma, 5)],
            ])
        : '<p>Use at least two tree steps and a hedge with nonzero gamma, usually closer to the money.</p>',
    ) +
    (risk.gamma === null
      ? ''
      : panel(
          'Local P&L approximation',
          legend(lines) +
            chart(lines, { x: 'Spot change (%)', zero: true }) +
            '<p>ΔV ≈ Δ × ΔS + ½ Γ × ΔS². Fractional sizing cancels both terms locally. Actual outcomes also depend on higher-order effects, volatility, time, costs and discrete rebalancing.</p>',
          '',
          'P&L (USD) by spot change (%) · Time and volatility held fixed',
        ))
  );
}

function modal(html) {
  $('#dialog').classList.remove('guide');
  $('#inner').innerHTML = html;
  $('#inner h2').id = 'dialog-title';
  $('#dialog').showModal();
  $('#dialog').scrollTop = 0;
}
function setupKey() {
  modal(
    '<h2>Market data</h2><p>AAPL works with the Twelve Data demo. For other US tickers, enter your own <a target="_blank" rel="noreferrer" href="https://twelvedata.com/">Twelve Data</a> key. Coverage and delays depend on the plan.</p>' +
      '<p>The browser sends the ticker and key directly to Twelve Data. The app keeps your key in memory for this tab only. Exports exclude it.</p><label class="field">API key<input id="api" type="password" autocomplete="off" placeholder="Optional for AAPL" maxlength="140"></label>' +
      '<p>Lookup uses the most recent daily close and annualizes the sample volatility of the last 30 available daily log returns using 252 trading days. Check for corporate actions and incomplete days.</p><div class="flex">' +
      act('savekey', 'Use key', 'button primary') +
      act('clearkey', 'Clear key', 'button') +
      '</div>',
  );
}
async function lookup(event) {
  event.preventDefault();
  const symbol = $('#quote input').value.trim().toUpperCase() || 'AAPL';
  const id = ++quoteJob;
  if (!/^[A-Z][A-Z0-9.-]{0,14}$/.test(symbol)) {
    $('#feed').textContent = 'Enter a valid US stock symbol.';
    return;
  }
  ticker = symbol;
  $('#quote input').value = symbol;
  if (!apiKey && symbol !== 'AAPL') {
    $('#feed').textContent = 'Add a Twelve Data key for ' + symbol + ' or use AAPL for the demo.';
    setupKey();
    return;
  }
  const showMsg = (s) => {
    if (id === quoteJob) $('#feed').textContent = s;
  };
  showMsg('Loading ' + symbol + '…');
  const controller = new AbortController(),
    timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const url = new URL('https://api.twelvedata.com/time_series');
    url.search = new URLSearchParams({
      symbol,
      interval: '1day',
      outputsize: 31,
      apikey: apiKey || 'demo',
    });
    const response = await fetch(url, {
      signal: controller.signal,
      cache: 'no-store',
      referrerPolicy: 'no-referrer',
    });
    const data = await response.json();
    if (id !== quoteJob) return;
    if (!response.ok || !data.values || data.values.length < 31 || data.meta.currency !== 'USD')
      throw Error();
    const closes = data.values.map((v) => Number(v.close)),
      returns = closes.slice(1).map((v, i) => Math.log(closes[i] / v));
    const mean = returns.reduce((x, y) => x + y) / returns.length;
    const vol = Math.sqrt(
      (252 * returns.reduce((s, r) => s + (r - mean) ** 2, 0)) / (returns.length - 1),
    );
    if (!(vol >= 0.0001 && vol <= 5 && closes[0] >= 0.001 && closes[0] <= 1e6)) throw Error();
    draft.spot = closes[0];
    draft.vol = +vol.toFixed(8);
    edits.delete('spot');
    edits.delete('vol');
    draftQuote =
      symbol +
      ' · ' +
      data.values[0].datetime +
      ' · Daily close & 30-session volatility · Twelve Data. Strike unchanged.';
    inputError = '';
    sidebar();
  } catch (err) {
    showMsg(
      'Quote unavailable. Check symbol, plan, rate limit or connection. Inputs unchanged. ' +
        draftQuote,
    );
  } finally {
    clearTimeout(timeout);
  }
}
function download() {
  const rows = [['Section', 'Item', 'Value', 'Detail']];
  const add = (section, item, value, detail = '') => rows.push([section, item, value, detail]);
  for (const [k, v] of Object.entries(p))
    add('Inputs', k, v ?? '', meta[k]?.[3] === '%' ? 'decimal' : '');
  if (quoted) add('Market data', 'Source', quoted);
  if (m)
    for (const k of ['price', 'se', 'lo', 'hi', 'k', 'positive'])
      add('Monte Carlo', k, m[k], m.se === 0 ? 'No observed variation' : '');
  if (t) {
    for (const k of ['price', 'u', 'd', 'prob', 'dt', 'disc']) add('Tree', k, t[k]);
    if (p.american)
      add('Tree', 'early exercise premium', t.price - E.tree({ ...p, american: false }).price);
    if (tab === 'tree') {
      const all = p.steps <= 150 ? E.tree(p, p.steps, p.steps) : treeData;
      add('Lattice', 'scope', p.steps <= 150 ? 'all nodes' : 'root and visible levels');
      rows.push([
        'Step',
        'Down moves',
        'Stock',
        'Option',
        'Intrinsic',
        'Hold',
        'Exercise',
        'Delta (hold)',
        'Bond (hold)',
      ]);
      all.rows.forEach((row) =>
        row.forEach((c) =>
          rows.push([c.i, c.j, c.x, c.value, c.immediate, c.hold, c.exercise, c.delta, c.bond]),
        ),
      );
    }
  }
  if (risk)
    for (const k of ['price', 'delta', 'gamma', 'theta', 'vega', 'rho'])
      if (risk[k] != null) add(source(), k, risk[k]);
  if (b) {
    b.parts.forEach((l) =>
      ['d1', 'd2', 'itm', 'delta', 'price'].forEach((k) =>
        add(type(l.s) + ' ' + l.k, k, l[k], 'Quantity ' + l.n + ' · Black-Scholes'),
      ),
    );
    if (tab === 'tree' && t && strategy())
      E.treeLegs(p).forEach((l) =>
        add('Tree legs', type(l.s) + ' ' + l.k, l.price, 'Quantity ' + l.n + ' · Net ' + l.n * l.price),
      );
    if (E.iv(p, p.premium) !== null) add('Black-Scholes', 'implied volatility', E.iv(p, p.premium));
  }
  add('Position', 'value', units() * price(), source());
  add('Position', 'quantity', units());
  if (scenario) {
    const [xs, vs, matrix] = scenario;
    if (p.american) add('Grid settings', 'Tree steps', gridCache.result.steps);
    if (isPath()) add('Grid settings', 'Paths per cell', gridCache.result.paths);
    vs.forEach((v, j) =>
      xs.forEach((s, i) => add('Sensitivity', s, matrix[j][i], 'Volatility ' + v)),
    );
  }
  if (tab === 'hedge' && risk) {
    const hedge = E.bsLeg({ ...p, time: ui.hTime, vol: ui.hVol }, ui.hSide, ui.hStrike);
    const res = E.hedge(risk, units(), hedge, ui.hMultiplier);
    for (const k of ['hStrike', 'hSide', 'hTime', 'hVol', 'hMultiplier'])
      add('Hedge inputs', k, ui[k]);
    add('Delta hedge', 'shares', -res.delta);
    if (risk.gamma != null) {
      add('Delta-gamma', 'contracts', res.lots);
      add('Delta-gamma', 'shares', res.stock);
    }
  }
  if (m && tab === 'mc') m.trace.forEach(([n, v]) => add('Convergence', n, v, 'paths'));
  const text = rows
    .map((row) => row.map((v) => '"' + String(v ?? '').replaceAll('"', '""') + '"').join(','))
    .join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\uFEFF' + text], { type: 'text/csv;charset=utf-8' }));
  a.download = 'options-' + tab + '-' + p.product + '.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function replaceDraft(values, source, symbol) {
  quoteJob++;
  draft = values;
  draftQuote = source;
  ticker = symbol;
  inputError = '';
  edits.clear();
  updateHedgeControls();
  sidebar();
}

const actions = {
  reset() {
    replaceDraft({ ...E.base, ...hedgeDefaults }, '', '');
  },
  discard() {
    const hedge = Object.fromEntries(Object.keys(hedgeDefaults).map((k) => [k, ui[k]]));
    replaceDraft({ ...p, ...hedge }, quoted, quoted.split(' · ')[0]);
  },
  atm() {
    if (edits.get('spot')?.error) return rejectDraft(edits.get('spot').error);
    draft.strike = draft.spot;
    edits.delete('strike');
    inputError = '';
    sidebar();
  },
  mobile() {
    const open = $('#sidebar').classList.toggle('open');
    $('[data-act="mobile"]').setAttribute('aria-expanded', String(open));
  },
  keys: setupKey,
  savekey() {
    const key = $('#api').value.trim();
    if (key) {
      apiKey = key;
      $('#dialog').close();
      sidebar();
      if (ticker) $('#quote').requestSubmit();
    }
  },
  clearkey() {
    apiKey = '';
    quoteJob++;
    $('#dialog').close();
    sidebar();
  },
  replay() {
    C.replay();
  },
  crr() {
    draft.manual = false;
    inputError = '';
    sidebar();
  },
  vanilla() {
    setProduct('vanilla');
  },
  earlier() {
    ui.start = Math.max(0, ui.start - 5);
    ui.center = Math.floor(ui.start / 2);
    redraw();
  },
  later() {
    ui.start = Math.min(p.steps - 5, ui.start + 5);
    ui.center = Math.floor(ui.start / 2);
    redraw();
  },
};
function setProduct(product) {
  draft.product = product;
  draft.american = false;
  draft.premium = null;
  edits.delete('premium');
  inputError = '';
  sidebar();
}

function editNumber(el) {
  const key = el.dataset.field;
  const [label, , , unit] = meta[key];
  const kind = integer.includes(key) ? 'a whole number ' : '';
  const error = el.validity.valid
    ? ''
    : `${label} must be ${kind}between ${el.min} and ${el.max}.`;
  edits.set(key, { value: el.value, error });
  draft[key] = error
    ? applied(key)
    : el.value === '' ? null : el.valueAsNumber / (unit === '%' ? 100 : 1);
  if (key === 'spot' || key === 'vol') {
    draftQuote = '';
    quoteJob++;
    $('#feed').textContent = 'Manual inputs';
  }
  inputError = '';
  updateControls();
}

document.addEventListener('input', (ev) => {
  const el = ev.target;
  if (el.type === 'number' && el.dataset.field) editNumber(el);
  if (el.matches('#quote input')) {
    quoteJob++;
    ticker = el.value;
    $('#feed').textContent = draftQuote;
  }
});
document.addEventListener('change', (ev) => {
  const el = ev.target;
  const key = el.dataset.field;
  if (key === 'product') return setProduct(el.value);
  if (key && el.type !== 'number') {
    if (key in draft) {
      draft[key] = el.value;
      inputError = '';
      updateControls();
    } else {
      ui[key] = el.value;
      redraw();
    }
  }
  if (el.id === 'start' || el.id === 'center') {
    if (!el.validity.valid || !el.value) {
      el.value = ui[el.id];
      return;
    }
    ui[el.id] = +el.value;
    if (el.id === 'start') ui.center = Math.floor(ui.start / 2);
    redraw();
  }
});
document.addEventListener('keydown', (e) => {
  if (e.target.matches('input[type=number]') && e.key === 'Enter') e.target.blur();
  if (e.target.dataset.node && (e.key === 'Enter' || e.key === ' ')) {
    e.preventDefault();
    pickNode(e.target.dataset.node);
  }
});
document.addEventListener('click', (ev) => {
  const btn = ev.target.closest('[data-set],[data-act],[data-node]');
  if (!btn) return;
  const { set, act, node, v } = btn.dataset;
  if (node) {
    pickNode(node);
    return;
  }
  if (act) {
    actions[act]();
    return;
  }
  const target = set in draft ? draft : ui;
  target[set] =
    typeof target[set] === 'boolean'
      ? v === 'true'
      : typeof target[set] === 'number'
        ? Number(v)
        : v;
  if (target === ui) return redraw();
  inputError = '';
  if (set in p) sidebar();
  else {
    updateHedgeControls();
    updateControls();
  }
});
$('nav').innerHTML = Object.entries(tabs)
  .map(([k, name]) => '<a href="#' + k + '">' + icon(k) + name + '</a>')
  .join('');
$('#help').innerHTML = icon('help');
$('#dialog button').innerHTML = icon('close');
$('#repo').innerHTML = icon('code');
$('#help').onclick = () => Guide.open(tab, tabs, icon, false);
$('#methods').onclick = () => Guide.open(tab, tabs, icon, true);
$('#export').innerHTML = icon('download') + 'Export CSV';
$('#export').onclick = download;
$('#run').onclick = () => calculate();
window.addEventListener('hashchange', () => {
  switchTab();
  window.scrollTo(0, 0);
});
sidebar();
switchTab(true);

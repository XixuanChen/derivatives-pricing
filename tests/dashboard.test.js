'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');
const Engine = require('../js/engine.js');
const app = readFileSync(require.resolve('../js/app.js'), 'utf8');

// Run the actual input handlers. Keep worker delivery under each test's control.
function dashboard() {
  const nodes = new Map(), events = {}, jobs = [], plays = [];
  function $(selector) {
    if (!nodes.has(selector))
      nodes.set(selector, {
        classList: { contains: () => false, toggle() {} },
        setAttribute() {},
        focus() {},
      });
    return nodes.get(selector);
  }
  class Worker {
    postMessage(inputs) {
      this.inputs = structuredClone(inputs);
      jobs.push(this);
    }
    finish() {
      this.onmessage({ data: { result: Engine.mc(this.inputs) } });
    }
    terminate() {}
  }
  runInNewContext(app, {
    Engine: { ...Engine, base: { ...Engine.base, paths: 100, dates: 4 } },
    Worker,
    Charts: {
      chart: () => '', clear() {}, render() {},
      replay: ({ automatic } = {}) => plays.push(automatic ? 'automatic' : 'manual'),
    },
    location: { hash: '#mc', protocol: 'http:' },
    window: { addEventListener() {} },
    document: {
      querySelector: $, querySelectorAll: () => [],
      addEventListener(name, fn) { events[name] = fn; },
    },
  });
  function edit(field, value) {
    const target = Object.assign($('#in-' + field), {
      type: 'number', dataset: { field }, value: String(value),
      valueAsNumber: value === '' ? NaN : Number(value),
      validity: { valid: value !== '' },
      matches: (selector) => selector === 'input[type=number]',
      blur: () => events.change({ target }),
    });
    events.input({ target });
    return target;
  }
  const click = (act) => events.click({ target: { closest: () => ({ dataset: { act } }) } });
  return { $, jobs, plays, edit, events, click };
}

test('typing, blur and Enter stage edits until one explicit recalculation', () => {
  const { $, jobs, edit, events } = dashboard();
  jobs[0].finish();
  const original = $('#view').innerHTML;
  edit('spot', 110).blur();
  events.keydown({ target: edit('vol', 30), key: 'Enter' });
  edit('spot', 112); // Still focused when Recalculate is invoked.
  assert.equal(jobs.length, 1);
  assert.equal($('#view').innerHTML, original);
  assert.equal($('#export').disabled, true);
  assert.equal($('#run').disabled, false);
  $('#run').onclick();
  assert.equal(jobs.length, 2);
  assert.deepEqual(jobs[1].inputs, { ...jobs[0].inputs, spot: 112, vol: 0.3 });
  assert.equal($('#pending').hidden, true);
  jobs[1].finish();
  assert.equal($('#export').disabled, false);
});

test('reverting or discarding invalid edits preserves the applied inputs and results', () => {
  const { $, jobs, edit, click } = dashboard();
  jobs[0].finish();
  const original = $('#view').innerHTML;
  edit('spot', 110);
  edit('spot', jobs[0].inputs.spot);
  assert.equal($('#run').disabled, true);
  edit('vol', 30);
  edit('spot', '');
  $('#run').onclick();
  assert.match($('#message').textContent, /spot/i);
  assert.equal($('#view').innerHTML, original);
  click('discard');
  assert.equal($('#pending').hidden, true);
  assert.equal($('#message').textContent, '');
  assert.equal($('#export').disabled, false);
  assert.equal(jobs.length, 1);
  edit('seed', 7);
  $('#run').onclick();
  assert.deepEqual(jobs[1].inputs, { ...jobs[0].inputs, seed: 7 });
});

test('a late result and repeated Replay clicks leave a staged seed untouched', () => {
  const { $, jobs, plays, edit, click } = dashboard();
  edit('seed', 7);
  jobs[0].finish();
  const original = $('#view').innerHTML;
  assert.match(original, /data-act="replay"/);
  click('replay');
  click('replay');
  assert.deepEqual(plays, ['automatic', 'manual', 'manual']);
  assert.equal(jobs.length, 1);
  assert.equal($('#view').innerHTML, original);
  assert.equal($('#pending').hidden, false);
  assert.equal($('#export').disabled, true);
  $('#run').onclick();
  assert.equal(jobs[1].inputs.seed, 7);
});

test('position edits reuse a simulation and superseded results cannot overwrite a newer run', () => {
  const { $, jobs, edit } = dashboard();
  edit('contracts', 2);
  $('#run').onclick();
  assert.equal(jobs.length, 1);
  assert.match($('#context').textContent, /Long 2 × 100/);
  edit('seed', 9);
  $('#run').onclick();
  assert.equal(jobs.length, 2);
  jobs[0].finish();
  assert.equal($('#export').disabled, true);
  assert.doesNotMatch($('#view').innerHTML, /data-act="replay"/);
  jobs[1].finish();
  assert.equal($('#export').disabled, false);
  assert.match($('#view').innerHTML, /data-act="replay"/);
  edit('multiplier', 50);
  $('#run').onclick();
  assert.equal(jobs.length, 2);
  assert.match($('#context').textContent, /Long 2 × 50/);
});

'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');

test('path replay advances, restarts and cancels without relying on browser timing', () => {
  const frames = new Set();
  function tick(time) {
    assert.equal(frames.size, 1);
    const [callback] = frames;
    frames.delete(callback);
    callback(time);
  }
  const element = () => ({ setAttribute(key, value) { this[key] = String(value); } });
  const clip = element(), head = element(), step = {};
  head.querySelector = (key) => ({ g: element(), text: step })[key];
  const box = {
    clientWidth: 640,
    querySelector: (key) => ({ '.cross': {}, 'clipPath rect': clip, '.playhead': head })[key],
  };
  let reduced = true;
  const source = readFileSync(require.resolve('../js/charts.js'), 'utf8');
  const charts = runInNewContext(source + '\nCharts;', {
    document: { querySelector: () => ({}), getElementById: () => box },
    window: { addEventListener() {}, matchMedia: () => ({ matches: reduced }) },
    innerHeight: 800,
    requestAnimationFrame(callback) {
      frames.add(callback);
      return callback;
    },
    cancelAnimationFrame: (callback) => frames.delete(callback),
  });
  const path = { color: 'blue', data: [[0, 100], [64, 110]] };
  const barrier = { color: 'red', dash: true, data: [[0, 120], [64, 120]] };
  charts.chart([path, barrier], { x: 'Step', animate: true });
  charts.render();
  assert.match(box.innerHTML, /class="sample-paths"[^>]*clip-path=.*?<\/g><path[^>]*stroke-dasharray/);
  assert.equal(charts.replay({ automatic: true }), false);
  assert.equal(frames.size, 0);

  assert.equal(charts.replay(), true);
  const left = Number(clip.width);
  tick(0);
  tick(1500);
  assert.ok(Number(clip.width) > left && Number(clip.width) < box.clientWidth);
  assert.equal(head.visibility, 'visible');
  assert.equal(step.textContent, 'Step 32 / 64');

  charts.replay();
  assert.equal(Number(clip.width), left);
  tick(1600);
  tick(4600);
  assert.equal(Number(clip.width), box.clientWidth);
  assert.equal(head.visibility, 'hidden');
  assert.equal(frames.size, 0);

  reduced = false;
  assert.equal(charts.replay({ automatic: true }), true);
  charts.clear();
  assert.equal(frames.size, 0);
  assert.equal(charts.replay(), false);
});

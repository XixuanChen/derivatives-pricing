'use strict';
importScripts('engine.js?v=4', 'scenarios.js?v=4');
self.onmessage = ({ data }) => {
  try {
    const result = data.type === 'grid' ? Scenarios.grid(data.inputs) : Engine.mc(data);
    self.postMessage({ result });
  } catch (e) {
    self.postMessage({ error: e.message });
  }
};

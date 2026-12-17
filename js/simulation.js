'use strict';
importScripts('engine.js');
self.onmessage = ({ data }) => {
  try {
    const result = Engine.mc(data);
    self.postMessage({ result });
  } catch (e) {
    self.postMessage({ error: e.message });
  }
};

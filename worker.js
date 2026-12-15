'use strict';

importScripts('engine.js');

self.onmessage = function (e) {
  const { id, k, seed } = e.data;
  try {
    const [p, s] = self.SudokuEngine.gen(k, seed);
    self.postMessage({ id, ok: true, p, s });
  } catch (err) {
    self.postMessage({ id, ok: false, error: err && err.message ? err.message : 'Generation failed' });
  }
};

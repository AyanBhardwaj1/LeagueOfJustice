// A tiny stand-in for AudioContext so the audio module can be tested in Node.
// Hot-path methods (start, stop, connect, param setters) do not allocate unless `record` is on.

function param(v = 0) {
  return {
    value: v,
    setValueAtTime(x) { this.value = x; return this; },
    setTargetAtTime() { return this; },
    linearRampToValueAtTime(x) { this.value = x; return this; },
    exponentialRampToValueAtTime(x) { this.value = x; return this; },
    cancelScheduledValues() { return this; },
  };
}
function node() { return { connect() {}, disconnect() {} }; }
// Like the real AudioBufferSourceNode: methods on the prototype, buffer behind an accessor (so
// every source has one shape, as in a browser, and the code under test is not deoptimised by
// the mock's own objects).
class MockSource {
  constructor(ctx) { this.ctx = ctx; this._buf = null; this.playbackRate = param(1); this.when = -1; }
  get buffer() { return this._buf; }
  set buffer(b) { this._buf = b; }
  connect() {}
  disconnect() {}
  start(when) { const ctx = this.ctx; this.when = when; ctx.started++; if (ctx.record) ctx.starts.push({ buffer: this._buf, when, rate: this.playbackRate.value }); }
  stop() {}
}

export function createMockContext({ record = true, sampleRate = 48000 } = {}) {
  const ctx = {
    sampleRate, currentTime: 0, state: 'running', destination: node(),
    record, starts: [], started: 0, created: 0,
    createGain() { const n = node(); n.gain = param(1); return n; },
    createStereoPanner() { const n = node(); n.pan = param(0); return n; },
    createDynamicsCompressor() { const n = node(); n.threshold = param(); n.knee = param(); n.ratio = param(); n.attack = param(); n.release = param(); return n; },
    createConvolver() { const n = node(); n.buffer = null; return n; },
    createBiquadFilter() { const n = node(); n.type = 'lowpass'; n.frequency = param(350); n.Q = param(1); n.gain = param(0); return n; },
    createBuffer(ch, len, sr) {
      const data = [];
      for (let c = 0; c < ch; c++) data.push(new Float32Array(len));
      return { numberOfChannels: ch, length: len, sampleRate: sr, duration: len / sr, getChannelData: (c) => data[c] };
    },
    createBufferSource() {
      ctx.created++;
      return new MockSource(ctx);
    },
    resume() { return Promise.resolve(); },
    close() { return Promise.resolve(); },
  };
  return ctx;
}

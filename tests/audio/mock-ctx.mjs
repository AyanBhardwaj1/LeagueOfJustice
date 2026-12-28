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

export function createMockContext({ record = true, sampleRate = 48000 } = {}) {
  const ctx = {
    sampleRate, currentTime: 0, state: 'running', destination: node(),
    record, starts: [], started: 0, created: 0,
    createGain() { const n = node(); n.gain = param(1); return n; },
    createStereoPanner() { const n = node(); n.pan = param(0); return n; },
    createDynamicsCompressor() { const n = node(); n.threshold = param(); n.knee = param(); n.ratio = param(); n.attack = param(); n.release = param(); return n; },
    createConvolver() { const n = node(); n.buffer = null; return n; },
    createBuffer(ch, len, sr) {
      const data = [];
      for (let c = 0; c < ch; c++) data.push(new Float32Array(len));
      return { numberOfChannels: ch, length: len, sampleRate: sr, duration: len / sr, getChannelData: (c) => data[c] };
    },
    createBufferSource() {
      ctx.created++;
      const s = node();
      s.buffer = null; s.playbackRate = param(1); s.when = -1;
      s.start = function (when) { this.when = when; ctx.started++; if (ctx.record) ctx.starts.push({ buffer: this.buffer, when, rate: this.playbackRate.value }); };
      s.stop = function () {};
      return s;
    },
    resume() { return Promise.resolve(); },
    close() { return Promise.resolve(); },
  };
  return ctx;
}

/* Kissa Talk — microphone capture (16 kHz PCM16) and streaming playback (PCM16, 24 kHz) */
window.KT = window.KT || {};

(function () {
  // AudioWorklet that downsamples the mic to 16 kHz, converts to Int16 and posts ~100 ms chunks.
  const WORKLET_SRC = `
class KTCapture extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this.ratio = sampleRate / 16000;
    this.pos = 0;
    this.acc = 0; this.accN = 0;
    this.out = new Int16Array(1600);
    this.i = 0;
    this.sumSq = 0; this.n = 0;
  }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (!ch) return true;
    for (let k = 0; k < ch.length; k++) {
      const v = ch[k];
      this.sumSq += v * v; this.n++;
      this.acc += v; this.accN++;
      this.pos += 1;
      if (this.pos >= this.ratio) {
        this.pos -= this.ratio;
        let s = this.acc / this.accN;
        this.acc = 0; this.accN = 0;
        s = Math.max(-1, Math.min(1, s));
        this.out[this.i++] = s < 0 ? s * 0x8000 : s * 0x7fff;
        if (this.i === this.out.length) {
          const level = Math.sqrt(this.sumSq / Math.max(1, this.n));
          this.port.postMessage({ pcm: this.out.buffer, level }, [this.out.buffer]);
          this.out = new Int16Array(1600);
          this.i = 0; this.sumSq = 0; this.n = 0;
        }
      }
    }
    return true;
  }
}
registerProcessor('kt-capture', KTCapture);
`;

  function bufToBase64(buf) {
    const bytes = new Uint8Array(buf);
    let bin = '';
    const step = 0x8000;
    for (let i = 0; i < bytes.length; i += step) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + step));
    }
    return btoa(bin);
  }

  function base64ToInt16(b64) {
    const bin = atob(b64);
    const len = bin.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
    return new Int16Array(bytes.buffer, 0, Math.floor(len / 2));
  }

  // Same logic as the worklet, for the ScriptProcessor fallback (main thread).
  class Downsampler {
    constructor(inRate, onChunk) {
      this.ratio = inRate / 16000;
      this.onChunk = onChunk;
      this.pos = 0; this.acc = 0; this.accN = 0;
      this.out = new Int16Array(1600); this.i = 0;
      this.sumSq = 0; this.n = 0;
    }
    push(ch) {
      for (let k = 0; k < ch.length; k++) {
        const v = ch[k];
        this.sumSq += v * v; this.n++;
        this.acc += v; this.accN++;
        this.pos += 1;
        if (this.pos >= this.ratio) {
          this.pos -= this.ratio;
          let s = this.acc / this.accN;
          this.acc = 0; this.accN = 0;
          s = Math.max(-1, Math.min(1, s));
          this.out[this.i++] = s < 0 ? s * 0x8000 : s * 0x7fff;
          if (this.i === this.out.length) {
            const level = Math.sqrt(this.sumSq / Math.max(1, this.n));
            this.onChunk(this.out.buffer, level);
            this.out = new Int16Array(1600);
            this.i = 0; this.sumSq = 0; this.n = 0;
          }
        }
      }
    }
  }

  class AudioEngine {
    constructor() {
      this.ctx = null;
      this.stream = null;
      this.node = null;
      this.source = null;
      this.onChunk = null;     // (base64) => void
      this.onMicLevel = null;  // (0..1) => void
      this.muted = false;
      // playback
      this.outGain = null;
      this.analyser = null;
      this.nextTime = 0;
      this.playing = new Set();
      this.speakingSeconds = 0; // user speaking time estimate
    }

    async start() {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      if (this.ctx.state === 'suspended') await this.ctx.resume();

      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 }
      });

      this.source = this.ctx.createMediaStreamSource(this.stream);
      const handle = (pcm, level) => {
        if (this.onMicLevel) this.onMicLevel(this.muted ? 0 : level);
        if (!this.muted && level > 0.02) this.speakingSeconds += 0.1;
        if (!this.muted) this.record(new Int16Array(pcm), level);
        if (this.muted || !this.onChunk) return;
        this.onChunk(bufToBase64(pcm));
      };

      // Preferred: AudioWorklet. It is blocked when the page is opened as a local file
      // (file://, origin "null"), so fall back to ScriptProcessor in that case.
      let usingWorklet = false;
      if (this.ctx.audioWorklet && location.protocol !== 'file:') {
        try {
          const url = URL.createObjectURL(new Blob([WORKLET_SRC], { type: 'application/javascript' }));
          await this.ctx.audioWorklet.addModule(url);
          URL.revokeObjectURL(url);
          this.node = new AudioWorkletNode(this.ctx, 'kt-capture');
          this.node.port.onmessage = (e) => handle(e.data.pcm, e.data.level);
          usingWorklet = true;
        } catch (err) {
          console.warn('AudioWorklet unavailable, using fallback:', err);
        }
      }
      if (!usingWorklet) {
        const down = new Downsampler(this.ctx.sampleRate, handle);
        this.node = this.ctx.createScriptProcessor(4096, 1, 1);
        this.node.onaudioprocess = (e) => down.push(e.inputBuffer.getChannelData(0));
      }
      this.captureMode = usingWorklet ? 'worklet' : 'script';
      // Keep the graph alive without echoing the mic to the speakers.
      const sink = this.ctx.createGain();
      sink.gain.value = 0;
      this.source.connect(this.node);
      this.node.connect(sink);
      sink.connect(this.ctx.destination);

      // Playback chain
      this.outGain = this.ctx.createGain();
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 512;
      this.outGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);
      this.nextTime = 0;
    }

    setMuted(m) { this.muted = m; }

    // Keep only the learner's voiced parts (for pronunciation feedback), max ~5 minutes, in memory only.
    record(chunk, level) {
      if (!this.rec) { this.rec = []; this.recSamples = 0; this.hang = 0; this.prev = null; }
      const voiced = level > 0.015 && !this.isPlaying();
      const push = (c) => {
        this.rec.push(c); this.recSamples += c.length;
        while (this.recSamples > 16000 * 300) this.recSamples -= this.rec.shift().length;
      };
      if (voiced) {
        if (this.prev && this.hang === 0) push(this.prev);
        push(chunk); this.hang = 4;
      } else if (this.hang > 0) {
        push(chunk); this.hang--;
      }
      this.prev = chunk;
    }

    recordedSeconds() { return this.rec ? this.recSamples / 16000 : 0; }

    // 16 kHz mono 16-bit WAV of the learner's voice, base64 (or null if too short)
    recordingWavBase64() {
      if (!this.rec || this.recSamples < 16000 * 3) return null;
      const n = this.recSamples;
      const buf = new ArrayBuffer(44 + n * 2);
      const v = new DataView(buf);
      const w = (o, str) => { for (let i = 0; i < str.length; i++) v.setUint8(o + i, str.charCodeAt(i)); };
      w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt ');
      v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
      v.setUint32(24, 16000, true); v.setUint32(28, 32000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
      w(36, 'data'); v.setUint32(40, n * 2, true);
      let off = 44;
      for (const c of this.rec) { new Int16Array(buf, off, c.length).set(c); off += c.length * 2; }
      return bufToBase64(buf);
    }

    // Play a base64 PCM16 chunk. sampleRate defaults to 24000 (Gemini Live output).
    play(b64, sampleRate) {
      if (!this.ctx) return;
      const int16 = base64ToInt16(b64);
      if (!int16.length) return;
      const rate = sampleRate || 24000;
      const buf = this.ctx.createBuffer(1, int16.length, rate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < int16.length; i++) data[i] = int16[i] / 32768;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.connect(this.outGain);
      const now = this.ctx.currentTime;
      if (this.nextTime < now + 0.04) this.nextTime = now + 0.04;
      src.start(this.nextTime);
      this.nextTime += buf.duration;
      this.playing.add(src);
      src.onended = () => this.playing.delete(src);
    }

    isPlaying() { return this.playing.size > 0; }

    // Stop AI speech immediately (user interrupted)
    flush() {
      this.playing.forEach(s => { try { s.stop(); } catch (e) {} });
      this.playing.clear();
      this.nextTime = 0;
    }

    outputLevel() {
      if (!this.analyser) return 0;
      const arr = new Uint8Array(this.analyser.fftSize);
      this.analyser.getByteTimeDomainData(arr);
      let sum = 0;
      for (let i = 0; i < arr.length; i++) { const v = (arr[i] - 128) / 128; sum += v * v; }
      return Math.sqrt(sum / arr.length);
    }

    async stop() {
      this.flush();
      try { if (this.node) this.node.disconnect(); } catch (e) {}
      try { if (this.source) this.source.disconnect(); } catch (e) {}
      if (this.stream) this.stream.getTracks().forEach(t => t.stop());
      if (this.ctx) { try { await this.ctx.close(); } catch (e) {} }
      this.ctx = null; this.stream = null; this.node = null; this.source = null;
    }
  }

  KT.AudioEngine = AudioEngine;
})();

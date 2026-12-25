/**
 * RhythmAudioEngine
 * Drives either a built-in procedural synthwave/EDM sequencer whose BPM
 * scales dynamically with car speed, or a user-selected audio file whose
 * playbackRate scales up (with pitch preserved) as speed increases.
 */
class RhythmAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.analyser = null;
    this.freqData = null;

    this.mode = 'synth'; // 'synth' | 'custom'
    this.isPlaying = false;
    this.baseBpm = 120;
    this.tempoMultiplier = 1.0;

    // Procedural sequencer state
    this.stepIndex = 0;
    this.nextNoteTime = 0;
    this.schedulerTimer = null;
    this.onBeatCallback = null;

    // Custom audio element state
    this.customFileUrl = null;
    this.audioEl = null;
    this.mediaSource = null;
    this.noiseBuffer = null;

    // Synthwave progression (A minor: A2, F2, C3, G2)
    this.bassNotes = [110.0, 110.0, 87.31, 87.31, 130.81, 130.81, 98.0, 98.0];
    this.arpScale = [220.0, 261.63, 329.63, 392.0, 440.0, 523.25, 659.25, 523.25];
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.65;

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 128;
      this.freqData = new Uint8Array(this.analyser.frequencyBinCount);

      this.masterGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);

      // Pre-generate a reusable 0.5s white-noise buffer to avoid per-hit allocations
      const len = Math.floor(this.ctx.sampleRate * 0.5);
      this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  setCustomFile(file) {
    if (this.customFileUrl) {
      URL.revokeObjectURL(this.customFileUrl);
    }
    this.customFileUrl = URL.createObjectURL(file);
  }

  start(mode, onBeatCallback) {
    this.ensureContext();
    this.stop();

    this.mode = mode === 'custom' && this.customFileUrl ? 'custom' : 'synth';
    this.onBeatCallback = onBeatCallback;
    this.tempoMultiplier = 1.0;
    this.isPlaying = true;

    if (this.mode === 'custom') {
      this.startCustomAudio();
    } else {
      this.stepIndex = 0;
      this.nextNoteTime = this.ctx.currentTime + 0.05;
      this.schedulerTimer = setInterval(() => this.scheduleSynthSteps(), 25);
    }
  }

  startCustomAudio() {
    if (!this.audioEl) {
      this.audioEl = new Audio();
      this.audioEl.loop = true;
      this.mediaSource = this.ctx.createMediaElementSource(this.audioEl);
      this.mediaSource.connect(this.masterGain);
    }
    this.audioEl.src = this.customFileUrl;
    this.audioEl.preservesPitch = true;
    this.audioEl.mozPreservesPitch = true;
    this.audioEl.webkitPreservesPitch = true;
    this.audioEl.playbackRate = this.tempoMultiplier;
    this.audioEl.currentTime = 0;
    this.audioEl.play().catch(() => {
      // Fallback to synth if custom audio fails to decode
      this.mode = 'synth';
      this.stepIndex = 0;
      this.nextNoteTime = this.ctx.currentTime + 0.05;
      this.schedulerTimer = setInterval(() => this.scheduleSynthSteps(), 25);
    });
  }

  stop() {
    this.isPlaying = false;
    if (this.schedulerTimer) {
      clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
    if (this.audioEl) {
      this.audioEl.pause();
    }
  }

  pause() {
    if (!this.isPlaying) return;
    this.isPlaying = false;
    if (this.schedulerTimer) {
      clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
    if (this.mode === 'custom' && this.audioEl) {
      this.audioEl.pause();
    }
  }

  resume(requestedMode) {
    if (this.isPlaying) return;
    this.ensureContext();
    const targetMode = requestedMode === 'custom' && this.customFileUrl ? 'custom' : 'synth';
    if (targetMode !== this.mode) {
      const savedTempo = this.tempoMultiplier;
      this.start(targetMode, this.onBeatCallback);
      this.setTempoMultiplier(savedTempo);
      return;
    }
    this.isPlaying = true;
    if (this.mode === 'custom' && this.audioEl) {
      this.audioEl.play().catch(() => {});
    } else {
      this.nextNoteTime = this.ctx.currentTime + 0.05;
      this.schedulerTimer = setInterval(() => this.scheduleSynthSteps(), 25);
    }
  }

  setTempoMultiplier(multiplier) {
    this.tempoMultiplier = Math.max(1.0, Math.min(2.4, multiplier));
    if (this.mode === 'custom' && this.audioEl) {
      this.audioEl.playbackRate = this.tempoMultiplier;
    }
  }

  getCurrentBpm() {
    return Math.round(this.baseBpm * this.tempoMultiplier);
  }

  /**
   * Returns normalized bass energy [0..1] for pulsing highway visuals.
   */
  getBassEnergy() {
    if (!this.analyser || !this.freqData || !this.isPlaying) return 0;
    this.analyser.getByteFrequencyData(this.freqData);
    let sum = 0;
    const bins = 6;
    for (let i = 0; i < bins; i++) {
      sum += this.freqData[i];
    }
    return sum / (bins * 255);
  }

  scheduleSynthSteps() {
    if (!this.isPlaying) return;
    const lookahead = 0.12;
    while (this.nextNoteTime < this.ctx.currentTime + lookahead) {
      this.playSynthStep(this.stepIndex, this.nextNoteTime);
      const currentBpm = this.baseBpm * this.tempoMultiplier;
      const sixteenthDuration = 60 / currentBpm / 4;
      this.nextNoteTime += sixteenthDuration;
      this.stepIndex = (this.stepIndex + 1) % 32;
    }
  }

  playSynthStep(step, time) {
    // 4-on-the-floor kick on every quarter note (steps 0, 4, 8, 12...)
    if (step % 4 === 0) {
      this.triggerKick(time);
      if (this.onBeatCallback) {
        this.onBeatCallback(step / 4);
      }
    }

    // Crisp snare on beats 2 and 4 (steps 4, 12, 20, 28)
    if (step % 8 === 4) {
      this.triggerSnare(time);
    }

    // Off-beat open/closed hi-hats
    if (step % 2 === 1) {
      this.triggerHat(time, step % 4 === 2 ? 0.08 : 0.04);
    }

    // Driving 8th-note synthwave bass
    if (step % 2 === 0) {
      const barIdx = Math.floor(step / 4) % this.bassNotes.length;
      this.triggerBass(time, this.bassNotes[barIdx]);
    }

    // Arpeggiated lead melody
    const arpFreq = this.arpScale[(step + Math.floor(step / 8)) % this.arpScale.length];
    this.triggerArp(time, arpFreq);
  }

  triggerKick(time) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.11);

    gain.gain.setValueAtTime(0.85, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.16);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + 0.17);
  }

  triggerSnare(time) {
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(900, time);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.32, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.11);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start(time);
    noise.stop(time + 0.12);
  }

  triggerHat(time, volume) {
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(6500, time);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.035);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start(time);
    noise.stop(time + 0.04);
  }

  triggerBass(time, freq) {
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(620, time);
    filter.frequency.exponentialRampToValueAtTime(180, time + 0.12);

    gain.gain.setValueAtTime(0.24, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.14);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + 0.15);
  }

  triggerArp(time, freq) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);

    gain.gain.setValueAtTime(0.09, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.09);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + 0.1);
  }

  playSteerSfx() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.06);
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  playNearMissSfx() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.setValueAtTime(880, now + 0.05);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  playCrashSfx() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const bufferSize = this.ctx.sampleRate * 0.45;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(110, now + 0.42);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.7, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start(now);
  }
}

window.RhythmAudioEngine = RhythmAudioEngine;

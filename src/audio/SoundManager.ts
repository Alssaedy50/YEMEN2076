/**
 * 100% offline procedural Web Audio API synthesizer.
 * Zero external audio assets required — safe for Capacitor Android APK & offline PWA.
 */
export class SoundManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;

  // Dynamic engine voices
  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;

  // Nitro whoosh noise
  private nitroSource: AudioBufferSourceNode | null = null;
  private nitroFilter: BiquadFilterNode | null = null;
  private nitroGain: GainNode | null = null;

  // Tire screech / drift noise
  private screechSource: AudioBufferSourceNode | null = null;
  private screechFilter: BiquadFilterNode | null = null;
  private screechGain: GainNode | null = null;

  // Procedural rain ambience + wet asphalt tire spray
  private rainSource: AudioBufferSourceNode | null = null;
  private rainFilter: BiquadFilterNode | null = null;
  private rainGain: GainNode | null = null;
  private wetTireFilter: BiquadFilterNode | null = null;
  private wetTireGain: GainNode | null = null;
  private rainActive = false;

  // Ambient music sequencer timer
  private musicInterval: number | null = null;
  private musicStep = 0;

  private musicMuted = false;
  private sfxMuted = false;
  private unlocked = false;
  private running = false;
  private paused = false;

  constructor(musicMuted = false, sfxMuted = false) {
    this.musicMuted = musicMuted;
    this.sfxMuted = sfxMuted;
  }

  public unlock(): void {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.8;
      this.masterGain.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicMuted ? 0 : 0.22;
      this.musicGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxMuted ? 0 : 0.45;
      this.sfxGain.connect(this.masterGain);

      this.setupEngineVoices();
      this.setupNitroVoice();
      this.setupScreechVoice();
      this.setupRainVoice();
      this.startAmbientSynth();

      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      this.unlocked = true;
    } catch {
      // Gracefully disable audio if browser blocks AudioContext
    }
  }

  private setupEngineVoices(): void {
    if (!this.ctx || !this.sfxGain) return;

    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 260;

    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0.0;

    this.engineOsc1 = this.ctx.createOscillator();
    this.engineOsc1.type = 'sawtooth';
    this.engineOsc1.frequency.value = 58;

    this.engineOsc2 = this.ctx.createOscillator();
    this.engineOsc2.type = 'triangle';
    this.engineOsc2.frequency.value = 116;

    this.engineOsc1.connect(this.engineFilter);
    this.engineOsc2.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.sfxGain);

    this.engineOsc1.start();
    this.engineOsc2.start();
  }

  private setupNitroVoice(): void {
    if (!this.ctx || !this.sfxGain) return;

    const bufferSize = this.ctx.sampleRate * 2;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    this.nitroSource = this.ctx.createBufferSource();
    this.nitroSource.buffer = noiseBuffer;
    this.nitroSource.loop = true;

    this.nitroFilter = this.ctx.createBiquadFilter();
    this.nitroFilter.type = 'bandpass';
    this.nitroFilter.frequency.value = 950;
    this.nitroFilter.Q.value = 1.4;

    this.nitroGain = this.ctx.createGain();
    this.nitroGain.gain.value = 0;

    this.nitroSource.connect(this.nitroFilter);
    this.nitroFilter.connect(this.nitroGain);
    this.nitroGain.connect(this.sfxGain);
    this.nitroSource.start();
  }

  private startAmbientSynth(): void {
    if (this.musicInterval !== null) return;
    // Hijaz-inspired futuristic scale frequencies (D Hijaz: D, Eb, F#, G, A, Bb, C#)
    const arpNotes = [146.83, 220.0, 293.66, 311.13, 369.99, 392.0, 369.99, 293.66];
    const bassNotes = [73.42, 73.42, 77.78, 73.42];

    this.musicInterval = window.setInterval(() => {
      if (!this.ctx || !this.musicGain || this.musicMuted || this.paused || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;

      const noteFreq = arpNotes[this.musicStep % arpNotes.length];
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(noteFreq, now);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(this.running ? 1400 : 850, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(this.running ? 0.14 : 0.08, now + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicGain);

      osc.start(now);
      osc.stop(now + 0.7);

      // Subtle warm bass drone every 4 beats
      if (this.musicStep % 4 === 0) {
        const bassFreq = bassNotes[Math.floor(this.musicStep / 4) % bassNotes.length];
        const bOsc = this.ctx.createOscillator();
        const bGain = this.ctx.createGain();
        bOsc.type = 'sine';
        bOsc.frequency.setValueAtTime(bassFreq, now);
        bGain.gain.setValueAtTime(0.001, now);
        bGain.gain.linearRampToValueAtTime(0.24, now + 0.25);
        bGain.gain.exponentialRampToValueAtTime(0.001, now + 1.85);
        bOsc.connect(bGain);
        bGain.connect(this.musicGain);
        bOsc.start(now);
        bOsc.stop(now + 1.9);
      }

      this.musicStep = (this.musicStep + 1) % 32;
    }, 480);
  }

  public setMuted(musicMuted: boolean, sfxMuted: boolean): void {
    this.musicMuted = musicMuted;
    this.sfxMuted = sfxMuted;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.musicGain) {
      this.musicGain.gain.setTargetAtTime(musicMuted ? 0 : 0.22, now, 0.05);
    }
    if (this.sfxGain) {
      this.sfxGain.gain.setTargetAtTime(sfxMuted ? 0 : 0.45, now, 0.04);
    }
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.musicGain) {
      this.musicGain.gain.setTargetAtTime(paused || this.musicMuted ? 0 : 0.22, now, 0.05);
    }
    if (paused) {
      this.setEngineRunning(false);
      this.rainGain?.gain.setTargetAtTime(0, now, 0.08);
      this.wetTireGain?.gain.setTargetAtTime(0, now, 0.06);
    } else if (this.rainActive && !this.sfxMuted) {
      this.rainGain?.gain.setTargetAtTime(0.055, now, 0.15);
    }
  }

  private setupScreechVoice(): void {
    if (!this.ctx || !this.sfxGain) return;
    const bufferSize = this.ctx.sampleRate * 2;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.screechSource = this.ctx.createBufferSource();
    this.screechSource.buffer = noiseBuffer;
    this.screechSource.loop = true;

    this.screechFilter = this.ctx.createBiquadFilter();
    this.screechFilter.type = 'bandpass';
    this.screechFilter.frequency.value = 1480;
    this.screechFilter.Q.value = 5.5;

    this.screechGain = this.ctx.createGain();
    this.screechGain.gain.value = 0;

    this.screechSource.connect(this.screechFilter);
    this.screechFilter.connect(this.screechGain);
    this.screechGain.connect(this.sfxGain);
    this.screechSource.start();
  }

  private setupRainVoice(): void {
    if (!this.ctx || !this.sfxGain) return;
    const bufferSize = this.ctx.sampleRate * 2;
    const rainBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = rainBuffer.getChannelData(0);
    // Soft pink-weighted noise for realistic rain pattering & wet road hiss
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.18) * 1.4));
    }

    this.rainSource = this.ctx.createBufferSource();
    this.rainSource.buffer = rainBuffer;
    this.rainSource.loop = true;

    this.rainFilter = this.ctx.createBiquadFilter();
    this.rainFilter.type = 'bandpass';
    this.rainFilter.frequency.value = 1850;
    this.rainFilter.Q.value = 0.7;

    this.rainGain = this.ctx.createGain();
    this.rainGain.gain.value = 0;

    this.wetTireFilter = this.ctx.createBiquadFilter();
    this.wetTireFilter.type = 'highpass';
    this.wetTireFilter.frequency.value = 2400;

    this.wetTireGain = this.ctx.createGain();
    this.wetTireGain.gain.value = 0;

    this.rainSource.connect(this.rainFilter);
    this.rainFilter.connect(this.rainGain);
    this.rainGain.connect(this.sfxGain);

    this.rainSource.connect(this.wetTireFilter);
    this.wetTireFilter.connect(this.wetTireGain);
    this.wetTireGain.connect(this.sfxGain);

    this.rainSource.start();
  }

  public setWeatherRain(active: boolean): void {
    this.rainActive = active;
    if (!this.ctx || !this.rainGain) return;
    const now = this.ctx.currentTime;
    const target = active && !this.paused && !this.sfxMuted ? 0.055 : 0;
    this.rainGain.gain.setTargetAtTime(target, now, 0.2);
    if (!active && this.wetTireGain) {
      this.wetTireGain.gain.setTargetAtTime(0, now, 0.1);
    }
  }

  public setEngineRunning(active: boolean): void {
    this.running = active;
    if (!this.ctx || !this.engineGain || !this.nitroGain) return;
    if (!active) {
      const now = this.ctx.currentTime;
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      this.nitroGain.gain.setTargetAtTime(0, now, 0.06);
      this.screechGain?.gain.setTargetAtTime(0, now, 0.06);
      this.wetTireGain?.gain.setTargetAtTime(0, now, 0.08);
    }
  }

  public updateTelemetry(
    speedKmh: number,
    nitroActive: boolean,
    rpmRatio = 0.5,
    driftIntensity = 0,
    isEv = false,
    isRain = false,
  ): void {
    if (!this.ctx || !this.running || this.sfxMuted || this.ctx.state !== 'running') return;
    if (!this.engineOsc1 || !this.engineOsc2 || !this.engineFilter || !this.engineGain) return;

    const now = this.ctx.currentTime;
    const ratio = Math.min(1, Math.max(0, speedKmh / 240));
    const rpm = Math.min(1, Math.max(0.1, rpmRatio));
    const baseFreq = isEv
      ? 145 + ratio * 380 + (nitroActive ? 90 : 0)
      : 54 + rpm * 128 + ratio * 22 + (nitroActive ? 28 : 0);

    this.engineOsc1.type = isEv ? 'sine' : 'sawtooth';
    this.engineOsc2.type = 'triangle';
    this.engineOsc1.frequency.setTargetAtTime(baseFreq, now, 0.045);
    this.engineOsc2.frequency.setTargetAtTime(baseFreq * (isEv ? 2.02 : 1.98), now, 0.045);
    this.engineFilter.frequency.setTargetAtTime(
      isEv ? 900 + ratio * 1600 : 220 + rpm * 980 + (nitroActive ? 600 : 0),
      now,
      0.06,
    );
    this.engineGain.gain.setTargetAtTime(
      (isEv ? 0.03 + ratio * 0.08 : 0.05 + ratio * 0.13) + (nitroActive ? 0.03 : 0),
      now,
      0.08,
    );

    if (this.nitroGain && this.nitroFilter) {
      this.nitroGain.gain.setTargetAtTime(nitroActive ? 0.22 : 0, now, 0.05);
      this.nitroFilter.frequency.setTargetAtTime(nitroActive ? 1100 + ratio * 750 : 600, now, 0.08);
    }

    if (this.screechGain && this.screechFilter) {
      const screechAmt = driftIntensity > 0.28 ? Math.min(0.11, (driftIntensity - 0.28) * 0.18) : 0;
      this.screechGain.gain.setTargetAtTime(screechAmt, now, 0.05);
      this.screechFilter.frequency.setTargetAtTime(1250 + driftIntensity * 650, now, 0.05);
    }

    if (this.rainGain && this.wetTireGain && this.wetTireFilter) {
      const activeRain = isRain || this.rainActive;
      this.rainGain.gain.setTargetAtTime(activeRain ? 0.055 : 0, now, 0.18);
      const sprayAmt = activeRain && speedKmh > 12 ? Math.min(0.085, ratio * 0.085) : 0;
      this.wetTireGain.gain.setTargetAtTime(sprayAmt, now, 0.08);
      this.wetTireFilter.frequency.setTargetAtTime(1900 + ratio * 1800, now, 0.08);
    }
  }

  public playShiftPop(): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted || this.ctx.state !== 'running') return;
    this.playNoiseBurst(0.055, 420, 1.1, 0.12);
  }

  public playNearMiss(): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(1180, now + 0.16);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
    osc.start(now);
    osc.stop(now + 0.24);
    this.playNoiseBurst(0.12, 1600, 1.8, 0.12);
  }

  public playOrbPickup(): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const notes = [587.33, 880, 1174.66];
    notes.forEach((f, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.045);
      gain.gain.setValueAtTime(0.001, now + idx * 0.045);
      gain.gain.linearRampToValueAtTime(0.18, now + idx * 0.045 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.045 + 0.22);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.onended = () => {
        osc.disconnect();
        gain.disconnect();
      };
      osc.start(now + idx * 0.045);
      osc.stop(now + idx * 0.045 + 0.24);
    });
  }

  public playCollision(): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    // Heavy low impact body
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.24);
    gain.gain.setValueAtTime(0.46, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
    osc.start(now);
    osc.stop(now + 0.29);

    // Short filtered noise crunch layer
    this.playNoiseBurst(0.14, 720, 1.2, 0.24);
  }

  public playGuardrailScrape(): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted || this.ctx.state !== 'running') return;
    this.playNoiseBurst(0.18, 1850, 2.8, 0.16);
  }

  public playJumpWhoosh(): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.22);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
    osc.start(now);
    osc.stop(now + 0.3);
    this.playNoiseBurst(0.24, 1100, 1.5, 0.1);
  }

  public playLandingThud(): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.16);
    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
    osc.start(now);
    osc.stop(now + 0.2);
  }

  private playNoiseBurst(duration: number, freq: number, q: number, volume: number): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = q;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.onended = () => {
      src.disconnect();
      filter.disconnect();
      gain.disconnect();
    };
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  public playLandmarkChime(): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    // Hijaz-inspired radiant chime (D, F#, A, D)
    const chord = [293.66, 369.99, 440, 587.33];
    chord.forEach((f, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const start = now + idx * 0.06;
      osc.frequency.setValueAtTime(f, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.16, start + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.72);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.onended = () => {
        osc.disconnect();
        gain.disconnect();
      };
      osc.start(start);
      osc.stop(start + 0.76);
    });
  }

  public playFinishFanfare(): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const melody = [293.66, 311.13, 369.99, 440, 587.33, 739.99];
    melody.forEach((f, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.09;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.22, t + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.95);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.onended = () => {
        osc.disconnect();
        gain.disconnect();
      };
      osc.start(t);
      osc.stop(t + 1.0);
    });
  }

  public playUiClick(): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(760, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.06);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public dispose(): void {
    if (this.musicInterval !== null) {
      window.clearInterval(this.musicInterval);
      this.musicInterval = null;
    }
    try {
      this.engineOsc1?.stop();
      this.engineOsc2?.stop();
      this.nitroSource?.stop();
      this.screechSource?.stop();
      this.rainSource?.stop();
      void this.ctx?.close();
    } catch {
      // Ignore already stopped oscillators
    }
    this.ctx = null;
    this.unlocked = false;
  }
}

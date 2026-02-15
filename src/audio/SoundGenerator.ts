/**
 * SoundGenerator — 27 purely synthetic sound synthesizers
 *
 * Categories:
 *   Drums      0-8   : Kick, Snare, HiHat, Clap, Rimshot, Tom, Shaker, Cowbell, Crash
 *   Bass       9-12  : SubBass, SynthBass, DistBass, Pizzicato
 *   Lead/Melody 13-17: SynthLead, FM, PWM, Bell, Pluck
 *   Pad/Texture 18-22: Pad, Strings, Noise, Drone, Atmosphere
 *   FX         23-26 : Sweep, Riser, Impact, Arpeggio
 */

export class SoundGenerator {
  // ─── routing helper ──────────────────────────────────────────────

  play(
    ctx: AudioContext,
    destination: AudioNode,
    soundId: number,
    time: number,
  ): void {
    const methods: Array<
      (ctx: AudioContext, dest: AudioNode, t: number) => void
    > = [
      this.kick,
      this.snare,
      this.hihat,
      this.clap,
      this.rimshot,
      this.tom,
      this.shaker,
      this.cowbell,
      this.crash,
      this.subBass,
      this.synthBass,
      this.distBass,
      this.pizzicato,
      this.synthLead,
      this.fmSynth,
      this.pwmLead,
      this.bell,
      this.pluck,
      this.pad,
      this.strings,
      this.noiseTexture,
      this.drone,
      this.atmosphere,
      this.sweep,
      this.riser,
      this.impact,
      this.arpeggio,
    ];

    const fn = methods[soundId];
    if (fn) {
      fn.call(this, ctx, destination, time);
    }
  }

  // ─── utility helpers ─────────────────────────────────────────────

  private noiseBuffer(ctx: AudioContext, duration: number): AudioBuffer {
    const length = Math.ceil(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private makeDistortionCurve(amount: number): Float32Array<ArrayBuffer> {
    const samples = 44100;
    const curve = new Float32Array(samples);
    const deg = Math.PI / 180;
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / samples - 1;
      curve[i] =
        ((3 + amount) * x * 20 * deg) /
        (Math.PI + amount * Math.abs(x));
    }
    return curve;
  }

  // ─── DRUMS (0-8) ────────────────────────────────────────────────

  /** 0 – Kick: pitch sweep + gain envelope */
  private kick(ctx: AudioContext, dest: AudioNode, t: number): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(150, t);
    osc.frequency.exponentialRampToValueAtTime(30, t + 0.12);

    gain.gain.setValueAtTime(1.0, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);

    // Sub-click transient
    const click = ctx.createOscillator();
    const clickGain = ctx.createGain();
    click.type = 'square';
    click.frequency.setValueAtTime(1200, t);
    click.frequency.exponentialRampToValueAtTime(80, t + 0.02);
    clickGain.gain.setValueAtTime(0.6, t);
    clickGain.gain.exponentialRampToValueAtTime(0.001, t + 0.04);

    osc.connect(gain).connect(dest);
    click.connect(clickGain).connect(dest);

    osc.start(t);
    osc.stop(t + 0.5);
    click.start(t);
    click.stop(t + 0.04);
  }

  /** 1 – Snare: noise + tonal component */
  private snare(ctx: AudioContext, dest: AudioNode, t: number): void {
    // Noise burst
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = this.noiseBuffer(ctx, 0.3);
    const noiseGain = ctx.createGain();
    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = 'highpass';
    noiseFilter.frequency.value = 1000;
    noiseGain.gain.setValueAtTime(0.8, t);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);

    noiseSrc.connect(noiseFilter).connect(noiseGain).connect(dest);

    // Tonal body
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(200, t);
    osc.frequency.exponentialRampToValueAtTime(120, t + 0.06);
    oscGain.gain.setValueAtTime(0.7, t);
    oscGain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);

    osc.connect(oscGain).connect(dest);

    noiseSrc.start(t);
    noiseSrc.stop(t + 0.3);
    osc.start(t);
    osc.stop(t + 0.12);
  }

  /** 2 – HiHat: 6 non-harmonic oscillators */
  private hihat(ctx: AudioContext, dest: AudioNode, t: number): void {
    const ratios = [2, 3, 4.16, 5.43, 6.79, 8.21];
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.35, t);
    masterGain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);

    const hpf = ctx.createBiquadFilter();
    hpf.type = 'highpass';
    hpf.frequency.value = 7000;

    masterGain.connect(hpf).connect(dest);

    ratios.forEach((ratio) => {
      const osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.value = 40 * ratio;
      osc.connect(masterGain);
      osc.start(t);
      osc.stop(t + 0.08);
    });
  }

  /** 3 – Clap: stacked noise bursts with small random timing offsets */
  private clap(ctx: AudioContext, dest: AudioNode, t: number): void {
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 2500;
    filter.Q.value = 1.2;
    filter.connect(dest);

    const offsets = [0, 0.01, 0.022, 0.035];
    offsets.forEach((offset) => {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer(ctx, 0.04);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.8, t + offset);
      g.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.04);
      src.connect(g).connect(filter);
      src.start(t + offset);
      src.stop(t + offset + 0.04);
    });

    // Tail
    const tail = ctx.createBufferSource();
    tail.buffer = this.noiseBuffer(ctx, 0.3);
    const tailGain = ctx.createGain();
    tailGain.gain.setValueAtTime(0.5, t + 0.035);
    tailGain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    tail.connect(tailGain).connect(filter);
    tail.start(t + 0.035);
    tail.stop(t + 0.3);
  }

  /** 4 – Rimshot: short triangle burst + high-passed noise click */
  private rimshot(ctx: AudioContext, dest: AudioNode, t: number): void {
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = 820;
    oscGain.gain.setValueAtTime(0.7, t);
    oscGain.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
    osc.connect(oscGain).connect(dest);
    osc.start(t);
    osc.stop(t + 0.045);

    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = this.noiseBuffer(ctx, 0.03);
    const noiseGain = ctx.createGain();
    const hpf = ctx.createBiquadFilter();
    hpf.type = 'highpass';
    hpf.frequency.value = 3500;
    noiseGain.gain.setValueAtTime(0.5, t);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, t + 0.03);
    noiseSrc.connect(hpf).connect(noiseGain).connect(dest);
    noiseSrc.start(t);
    noiseSrc.stop(t + 0.03);
  }

  /** 5 – Tom: pitched kick-like sweep, longer decay */
  private tom(ctx: AudioContext, dest: AudioNode, t: number): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(200, t);
    osc.frequency.exponentialRampToValueAtTime(80, t + 0.15);
    gain.gain.setValueAtTime(0.8, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
    osc.connect(gain).connect(dest);
    osc.start(t);
    osc.stop(t + 0.4);

    // Overtone
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(320, t);
    osc2.frequency.exponentialRampToValueAtTime(100, t + 0.1);
    gain2.gain.setValueAtTime(0.3, t);
    gain2.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    osc2.connect(gain2).connect(dest);
    osc2.start(t);
    osc2.stop(t + 0.2);
  }

  /** 6 – Shaker: filtered noise with tremolo */
  private shaker(ctx: AudioContext, dest: AudioNode, t: number): void {
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = this.noiseBuffer(ctx, 0.12);

    const bpf = ctx.createBiquadFilter();
    bpf.type = 'bandpass';
    bpf.frequency.value = 8000;
    bpf.Q.value = 2;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.45, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);

    noiseSrc.connect(bpf).connect(gain).connect(dest);
    noiseSrc.start(t);
    noiseSrc.stop(t + 0.12);
  }

  /** 7 – Cowbell: two square waves at non-harmonic ratios */
  private cowbell(ctx: AudioContext, dest: AudioNode, t: number): void {
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.5, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);

    const bpf = ctx.createBiquadFilter();
    bpf.type = 'bandpass';
    bpf.frequency.value = 900;
    bpf.Q.value = 3;

    gain.connect(bpf).connect(dest);

    [587, 845].forEach((freq) => {
      const osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.value = freq;
      osc.connect(gain);
      osc.start(t);
      osc.stop(t + 0.35);
    });
  }

  /** 8 – Crash: many oscillators + long noise tail */
  private crash(ctx: AudioContext, dest: AudioNode, t: number): void {
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.5, t);
    masterGain.gain.exponentialRampToValueAtTime(0.001, t + 1.8);

    const hpf = ctx.createBiquadFilter();
    hpf.type = 'highpass';
    hpf.frequency.value = 4000;
    masterGain.connect(hpf).connect(dest);

    // Metallic oscillators
    const freqs = [420, 560, 630, 840, 1050, 1260, 1680];
    freqs.forEach((freq) => {
      const osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.value = freq + (Math.random() * 20 - 10);
      osc.connect(masterGain);
      osc.start(t);
      osc.stop(t + 1.8);
    });

    // Noise
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = this.noiseBuffer(ctx, 2.0);
    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.4, t);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, t + 1.8);
    noiseSrc.connect(noiseGain).connect(masterGain);
    noiseSrc.start(t);
    noiseSrc.stop(t + 2.0);
  }

  // ─── BASS (9-12) ────────────────────────────────────────────────

  /** 9 – SubBass: deep sine with subtle harmonics */
  private subBass(ctx: AudioContext, dest: AudioNode, t: number): void {
    const freq = 55; // A1
    const duration = 0.4;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;

    // Subtle second harmonic
    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.value = freq * 2;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.7, t);
    gain.gain.setValueAtTime(0.7, t + duration * 0.6);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);

    const gain2 = ctx.createGain();
    gain2.gain.setValueAtTime(0.15, t);
    gain2.gain.exponentialRampToValueAtTime(0.001, t + duration * 0.7);

    osc.connect(gain).connect(dest);
    osc2.connect(gain2).connect(dest);

    osc.start(t);
    osc.stop(t + duration);
    osc2.start(t);
    osc2.stop(t + duration);
  }

  /** 10 – SynthBass: sawtooth through resonant low-pass */
  private synthBass(ctx: AudioContext, dest: AudioNode, t: number): void {
    const freq = 65.41; // C2
    const duration = 0.35;

    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = freq;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2000, t);
    filter.frequency.exponentialRampToValueAtTime(200, t + duration * 0.5);
    filter.Q.value = 8;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.6, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);

    osc.connect(filter).connect(gain).connect(dest);
    osc.start(t);
    osc.stop(t + duration);
  }

  /** 11 – DistBass: square wave through waveshaper distortion */
  private distBass(ctx: AudioContext, dest: AudioNode, t: number): void {
    const freq = 55; // A1
    const duration = 0.35;

    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.value = freq;

    const waveshaper = ctx.createWaveShaper();
    waveshaper.curve = this.makeDistortionCurve(80);
    waveshaper.oversample = '4x';

    const lpf = ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.setValueAtTime(800, t);
    lpf.frequency.exponentialRampToValueAtTime(250, t + duration);
    lpf.Q.value = 2;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.45, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);

    osc.connect(waveshaper).connect(lpf).connect(gain).connect(dest);
    osc.start(t);
    osc.stop(t + duration);
  }

  /** 12 – Pizzicato: plucked string-like bass */
  private pizzicato(ctx: AudioContext, dest: AudioNode, t: number): void {
    const freq = 82.41; // E2
    const duration = 0.6;

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = freq;

    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.value = freq * 3; // 3rd harmonic

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(4000, t);
    filter.frequency.exponentialRampToValueAtTime(freq * 2, t + 0.08);
    filter.Q.value = 1;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.6, t + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);

    const gain2 = ctx.createGain();
    gain2.gain.setValueAtTime(0, t);
    gain2.gain.linearRampToValueAtTime(0.15, t + 0.003);
    gain2.gain.exponentialRampToValueAtTime(0.001, t + 0.15);

    osc.connect(filter);
    osc2.connect(gain2).connect(filter);
    filter.connect(gain).connect(dest);

    osc.start(t);
    osc.stop(t + duration);
    osc2.start(t);
    osc2.stop(t + duration);
  }

  // ─── LEAD / MELODY (13-17) ──────────────────────────────────────

  /** 13 – SynthLead: detuned saw + square */
  private synthLead(ctx: AudioContext, dest: AudioNode, t: number): void {
    const freq = 523.25; // C5
    const duration = 0.3;

    const osc1 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.value = freq;

    const osc2 = ctx.createOscillator();
    osc2.type = 'square';
    osc2.frequency.value = freq * 1.005; // Slight detune

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(5000, t);
    filter.frequency.exponentialRampToValueAtTime(1500, t + duration);
    filter.Q.value = 3;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.4, t + 0.01);
    gain.gain.setValueAtTime(0.35, t + duration * 0.7);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain).connect(dest);

    osc1.start(t);
    osc1.stop(t + duration);
    osc2.start(t);
    osc2.stop(t + duration);
  }

  /** 14 – FM Synthesis: carrier modulated by modulator */
  private fmSynth(ctx: AudioContext, dest: AudioNode, t: number): void {
    const carrierFreq = 440; // A4
    const modFreq = 440 * 3; // 3:1 ratio
    const modIndex = 300;
    const duration = 0.35;

    const modulator = ctx.createOscillator();
    modulator.type = 'sine';
    modulator.frequency.value = modFreq;

    const modGain = ctx.createGain();
    modGain.gain.setValueAtTime(modIndex, t);
    modGain.gain.exponentialRampToValueAtTime(20, t + duration);

    const carrier = ctx.createOscillator();
    carrier.type = 'sine';
    carrier.frequency.value = carrierFreq;

    const outputGain = ctx.createGain();
    outputGain.gain.setValueAtTime(0, t);
    outputGain.gain.linearRampToValueAtTime(0.4, t + 0.008);
    outputGain.gain.exponentialRampToValueAtTime(0.001, t + duration);

    modulator.connect(modGain);
    modGain.connect(carrier.frequency);
    carrier.connect(outputGain).connect(dest);

    modulator.start(t);
    modulator.stop(t + duration);
    carrier.start(t);
    carrier.stop(t + duration);
  }

  /** 15 – PWM Lead: simulated pulse-width modulation via two saws */
  private pwmLead(ctx: AudioContext, dest: AudioNode, t: number): void {
    const freq = 392; // G4
    const duration = 0.35;

    // Two sawtooth oscillators with LFO-modulated phase offset
    const osc1 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.value = freq;

    const osc2 = ctx.createOscillator();
    osc2.type = 'sawtooth';
    osc2.frequency.value = freq;

    // LFO to detune second oscillator for PWM effect
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 4;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 3;
    lfo.connect(lfoGain);
    lfoGain.connect(osc2.frequency);

    // Invert osc2
    const invertGain = ctx.createGain();
    invertGain.gain.value = -1;

    const sumGain = ctx.createGain();
    sumGain.gain.setValueAtTime(0, t);
    sumGain.gain.linearRampToValueAtTime(0.35, t + 0.01);
    sumGain.gain.exponentialRampToValueAtTime(0.001, t + duration);

    osc1.connect(sumGain);
    osc2.connect(invertGain).connect(sumGain);
    sumGain.connect(dest);

    osc1.start(t);
    osc1.stop(t + duration);
    osc2.start(t);
    osc2.stop(t + duration);
    lfo.start(t);
    lfo.stop(t + duration);
  }

  /** 16 – Bell: FM with high ratio for inharmonic partials */
  private bell(ctx: AudioContext, dest: AudioNode, t: number): void {
    const freq = 830; // roughly G#5
    const duration = 1.5;

    // Carrier
    const carrier = ctx.createOscillator();
    carrier.type = 'sine';
    carrier.frequency.value = freq;

    // Modulator with irrational ratio for bell-like inharmonicity
    const mod = ctx.createOscillator();
    mod.type = 'sine';
    mod.frequency.value = freq * 1.414; // sqrt(2) ratio

    const modGain = ctx.createGain();
    modGain.gain.setValueAtTime(freq * 2, t);
    modGain.gain.exponentialRampToValueAtTime(10, t + duration);

    const outputGain = ctx.createGain();
    outputGain.gain.setValueAtTime(0, t);
    outputGain.gain.linearRampToValueAtTime(0.35, t + 0.002);
    outputGain.gain.exponentialRampToValueAtTime(0.001, t + duration);

    mod.connect(modGain);
    modGain.connect(carrier.frequency);
    carrier.connect(outputGain).connect(dest);

    mod.start(t);
    mod.stop(t + duration);
    carrier.start(t);
    carrier.stop(t + duration);
  }

  /** 17 – Pluck: Karplus-Strong inspired via filtered noise burst */
  private pluck(ctx: AudioContext, dest: AudioNode, t: number): void {
    const freq = 330; // E4
    const duration = 0.8;

    // Short noise burst as excitation
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = this.noiseBuffer(ctx, 0.015);

    // Resonant bandpass at target pitch
    const bpf = ctx.createBiquadFilter();
    bpf.type = 'bandpass';
    bpf.frequency.value = freq;
    bpf.Q.value = 50;

    // Envelope
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.6, t + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);

    // Lowpass to darken over time
    const lpf = ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.setValueAtTime(5000, t);
    lpf.frequency.exponentialRampToValueAtTime(freq, t + duration * 0.5);

    noiseSrc.connect(bpf).connect(lpf).connect(gain).connect(dest);

    // Also a sine oscillator to reinforce the pitch
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime(0, t);
    oscGain.gain.linearRampToValueAtTime(0.35, t + 0.003);
    oscGain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    osc.connect(oscGain).connect(dest);

    noiseSrc.start(t);
    noiseSrc.stop(t + 0.015);
    osc.start(t);
    osc.stop(t + duration);
  }

  // ─── PAD / TEXTURE (18-22) ──────────────────────────────────────

  /** 18 – Pad: detuned multiple oscillators, slow attack */
  private pad(ctx: AudioContext, dest: AudioNode, t: number): void {
    const freq = 261.63; // C4
    const duration = 2.0;
    const detunes = [-12, -5, 0, 5, 12]; // cents

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0, t);
    masterGain.gain.linearRampToValueAtTime(0.25, t + 0.4);
    masterGain.gain.setValueAtTime(0.25, t + duration - 0.5);
    masterGain.gain.linearRampToValueAtTime(0, t + duration);

    const lpf = ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.value = 2500;
    lpf.Q.value = 0.7;

    masterGain.connect(lpf).connect(dest);

    detunes.forEach((detune) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      osc.detune.value = detune;
      osc.connect(masterGain);
      osc.start(t);
      osc.stop(t + duration);
    });
  }

  /** 19 – Strings: layered saws with slow LFO vibrato */
  private strings(ctx: AudioContext, dest: AudioNode, t: number): void {
    const freq = 293.66; // D4
    const duration = 2.0;

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0, t);
    masterGain.gain.linearRampToValueAtTime(0.3, t + 0.6);
    masterGain.gain.setValueAtTime(0.3, t + duration - 0.6);
    masterGain.gain.linearRampToValueAtTime(0, t + duration);

    const lpf = ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.value = 3000;
    masterGain.connect(lpf).connect(dest);

    // Vibrato LFO
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 5.5;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 4; // 4 Hz vibrato depth
    lfo.connect(lfoGain);

    [-7, 0, 7].forEach((detune) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      osc.detune.value = detune;
      lfoGain.connect(osc.frequency);
      osc.connect(masterGain);
      osc.start(t);
      osc.stop(t + duration);
    });

    lfo.start(t);
    lfo.stop(t + duration);
  }

  /** 20 – Noise Texture: shaped and filtered noise */
  private noiseTexture(ctx: AudioContext, dest: AudioNode, t: number): void {
    const duration = 1.5;

    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = this.noiseBuffer(ctx, duration);

    const bpf = ctx.createBiquadFilter();
    bpf.type = 'bandpass';
    bpf.frequency.value = 1200;
    bpf.Q.value = 5;

    // LFO on filter frequency for movement
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.8;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 600;
    lfo.connect(lfoGain);
    lfoGain.connect(bpf.frequency);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.3, t + 0.2);
    gain.gain.setValueAtTime(0.3, t + duration - 0.3);
    gain.gain.linearRampToValueAtTime(0, t + duration);

    noiseSrc.connect(bpf).connect(gain).connect(dest);

    noiseSrc.start(t);
    noiseSrc.stop(t + duration);
    lfo.start(t);
    lfo.stop(t + duration);
  }

  /** 21 – Drone: deep layered oscillators with slow beating */
  private drone(ctx: AudioContext, dest: AudioNode, t: number): void {
    const freq = 65.41; // C2
    const duration = 3.0;

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0, t);
    masterGain.gain.linearRampToValueAtTime(0.25, t + 0.8);
    masterGain.gain.setValueAtTime(0.25, t + duration - 1.0);
    masterGain.gain.linearRampToValueAtTime(0, t + duration);

    const lpf = ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.value = 400;
    masterGain.connect(lpf).connect(dest);

    // Multiple slightly detuned oscillators for beating
    const configs: Array<{ type: OscillatorType; freqMul: number; vol: number }> = [
      { type: 'sine', freqMul: 1.0, vol: 0.5 },
      { type: 'sine', freqMul: 1.002, vol: 0.5 },
      { type: 'sine', freqMul: 2.0, vol: 0.2 },
      { type: 'triangle', freqMul: 0.998, vol: 0.3 },
      { type: 'sine', freqMul: 1.5, vol: 0.1 },
    ];

    configs.forEach(({ type, freqMul, vol }) => {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = freq * freqMul;
      const g = ctx.createGain();
      g.gain.value = vol;
      osc.connect(g).connect(masterGain);
      osc.start(t);
      osc.stop(t + duration);
    });
  }

  /** 22 – Atmosphere: ethereal noise + pitched oscillators */
  private atmosphere(ctx: AudioContext, dest: AudioNode, t: number): void {
    const duration = 2.5;

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0, t);
    masterGain.gain.linearRampToValueAtTime(0.2, t + 0.5);
    masterGain.gain.setValueAtTime(0.2, t + duration - 0.7);
    masterGain.gain.linearRampToValueAtTime(0, t + duration);
    masterGain.connect(dest);

    // Filtered noise
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = this.noiseBuffer(ctx, duration);
    const hpf = ctx.createBiquadFilter();
    hpf.type = 'highpass';
    hpf.frequency.value = 3000;
    const noiseGain = ctx.createGain();
    noiseGain.gain.value = 0.15;
    noiseSrc.connect(hpf).connect(noiseGain).connect(masterGain);
    noiseSrc.start(t);
    noiseSrc.stop(t + duration);

    // Shimmering high tones
    [1046.5, 1318.5, 1568].forEach((freq) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.06, t + 0.8);
      g.gain.exponentialRampToValueAtTime(0.001, t + duration);
      osc.connect(g).connect(masterGain);
      osc.start(t);
      osc.stop(t + duration);
    });
  }

  // ─── FX (23-26) ─────────────────────────────────────────────────

  /** 23 – Sweep: frequency sweep from low to high */
  private sweep(ctx: AudioContext, dest: AudioNode, t: number): void {
    const duration = 1.0;

    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(80, t);
    osc.frequency.exponentialRampToValueAtTime(4000, t + duration);

    const lpf = ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.setValueAtTime(100, t);
    lpf.frequency.exponentialRampToValueAtTime(8000, t + duration);
    lpf.Q.value = 10;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.35, t + 0.05);
    gain.gain.setValueAtTime(0.35, t + duration * 0.7);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);

    osc.connect(lpf).connect(gain).connect(dest);
    osc.start(t);
    osc.stop(t + duration);
  }

  /** 24 – Riser: accelerating noise with rising pitch */
  private riser(ctx: AudioContext, dest: AudioNode, t: number): void {
    const duration = 1.5;

    // Rising oscillator
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(200, t);
    osc.frequency.exponentialRampToValueAtTime(3000, t + duration);

    const lpf = ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.setValueAtTime(300, t);
    lpf.frequency.exponentialRampToValueAtTime(10000, t + duration);
    lpf.Q.value = 5;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.45, t + duration - 0.05);
    gain.gain.linearRampToValueAtTime(0, t + duration);

    osc.connect(lpf).connect(gain).connect(dest);
    osc.start(t);
    osc.stop(t + duration);

    // Rising noise
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = this.noiseBuffer(ctx, duration);
    const noiseHpf = ctx.createBiquadFilter();
    noiseHpf.type = 'highpass';
    noiseHpf.frequency.setValueAtTime(500, t);
    noiseHpf.frequency.exponentialRampToValueAtTime(8000, t + duration);
    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0, t);
    noiseGain.gain.linearRampToValueAtTime(0.2, t + duration - 0.05);
    noiseGain.gain.linearRampToValueAtTime(0, t + duration);
    noiseSrc.connect(noiseHpf).connect(noiseGain).connect(dest);
    noiseSrc.start(t);
    noiseSrc.stop(t + duration);
  }

  /** 25 – Impact: big downward sweep + sub boom + noise */
  private impact(ctx: AudioContext, dest: AudioNode, t: number): void {
    const duration = 0.8;

    // Sub boom
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(120, t);
    sub.frequency.exponentialRampToValueAtTime(25, t + 0.3);
    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.8, t);
    subGain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    sub.connect(subGain).connect(dest);
    sub.start(t);
    sub.stop(t + duration);

    // Downward sweep
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(3000, t);
    osc.frequency.exponentialRampToValueAtTime(50, t + 0.15);
    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime(0.5, t);
    oscGain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    osc.connect(oscGain).connect(dest);
    osc.start(t);
    osc.stop(t + 0.2);

    // Noise impact
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = this.noiseBuffer(ctx, 0.4);
    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.5, t);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    noiseSrc.connect(noiseGain).connect(dest);
    noiseSrc.start(t);
    noiseSrc.stop(t + 0.4);
  }

  /** 26 – Arpeggio: rapid sequence of tones ascending a chord */
  private arpeggio(ctx: AudioContext, dest: AudioNode, t: number): void {
    // C minor arpeggio spanning two octaves
    const notes = [261.63, 311.13, 392.0, 523.25, 622.25, 783.99];
    const noteSpacing = 0.06;
    const noteDuration = 0.18;

    notes.forEach((freq, i) => {
      const noteTime = t + i * noteSpacing;

      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;

      const lpf = ctx.createBiquadFilter();
      lpf.type = 'lowpass';
      lpf.frequency.setValueAtTime(freq * 6, noteTime);
      lpf.frequency.exponentialRampToValueAtTime(freq * 1.5, noteTime + noteDuration);
      lpf.Q.value = 3;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, noteTime);
      gain.gain.linearRampToValueAtTime(0.3, noteTime + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.001, noteTime + noteDuration);

      osc.connect(lpf).connect(gain).connect(dest);
      osc.start(noteTime);
      osc.stop(noteTime + noteDuration);
    });
  }
}

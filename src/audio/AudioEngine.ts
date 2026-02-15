import { AudioData } from '../constants/types';
import { SoundGenerator } from './SoundGenerator';
import { createFilter, createDelay } from './effects';

export class AudioEngine {
  private static instance: AudioEngine | null = null;

  private ctx: AudioContext | null = null;
  private masterGain!: GainNode;
  private compressor!: DynamicsCompressorNode;
  private filter!: BiquadFilterNode;
  private delayEffect!: { input: GainNode; output: GainNode };
  private analyser!: AnalyserNode;
  private analyserL!: AnalyserNode;
  private analyserR!: AnalyserNode;
  private splitter!: ChannelSplitterNode;
  private soundGenerator: SoundGenerator;

  private waveformL: Float32Array<ArrayBuffer> = new Float32Array(1024);
  private waveformR: Float32Array<ArrayBuffer> = new Float32Array(1024);
  private frequencyData: Uint8Array<ArrayBuffer> = new Uint8Array(1024);

  private constructor() {
    this.soundGenerator = new SoundGenerator();
  }

  static getInstance(): AudioEngine {
    if (!AudioEngine.instance) {
      AudioEngine.instance = new AudioEngine();
    }
    return AudioEngine.instance;
  }

  async init(): Promise<AudioContext> {
    if (this.ctx) return this.ctx;

    this.ctx = new AudioContext();

    // Resume on user gesture if suspended
    if (this.ctx.state === 'suspended') {
      const resume = async () => {
        await this.ctx!.resume();
        document.removeEventListener('click', resume);
        document.removeEventListener('touchstart', resume);
        document.removeEventListener('keydown', resume);
      };
      document.addEventListener('click', resume);
      document.addEventListener('touchstart', resume);
      document.addEventListener('keydown', resume);
    }

    this.buildMasterBus();

    return this.ctx;
  }

  private buildMasterBus(): void {
    const ctx = this.ctx!;

    // Master gain
    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = 0.8;

    // Compressor for limiting
    this.compressor = ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -6;
    this.compressor.knee.value = 10;
    this.compressor.ratio.value = 12;
    this.compressor.attack.value = 0.003;
    this.compressor.release.value = 0.15;

    // Filter (low-pass by default, fully open)
    this.filter = createFilter(ctx, 'lowpass', 20000, 1);

    // Delay effect
    this.delayEffect = createDelay(ctx, 0.0, 0.0, 0.0);

    // Main analyser
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 2048;
    this.analyser.smoothingTimeConstant = 0.8;

    // Channel splitter for LR separation
    this.splitter = ctx.createChannelSplitter(2);

    // Per-channel analysers
    this.analyserL = ctx.createAnalyser();
    this.analyserL.fftSize = 2048;
    this.analyserL.smoothingTimeConstant = 0.8;

    this.analyserR = ctx.createAnalyser();
    this.analyserR.fftSize = 2048;
    this.analyserR.smoothingTimeConstant = 0.8;

    // Allocate typed arrays
    this.waveformL = new Float32Array(this.analyserL.fftSize);
    this.waveformR = new Float32Array(this.analyserR.fftSize);
    this.frequencyData = new Uint8Array(this.analyser.frequencyBinCount);

    // Chain: masterGain → filter → delayInput → delayOutput → compressor → analyser → splitter → destination
    this.masterGain.connect(this.filter);
    this.filter.connect(this.delayEffect.input);
    this.delayEffect.output.connect(this.compressor);
    this.compressor.connect(this.analyser);
    this.analyser.connect(ctx.destination);

    // Splitter for LR analysis
    this.analyser.connect(this.splitter);
    this.splitter.connect(this.analyserL, 0);
    this.splitter.connect(this.analyserR, 1);
  }

  getContext(): AudioContext | null {
    return this.ctx;
  }

  getMasterBus(): GainNode {
    return this.masterGain;
  }

  getAnalyser(): AnalyserNode {
    return this.analyser;
  }

  setMasterVolume(value: number): void {
    if (this.masterGain) {
      this.masterGain.gain.setTargetAtTime(
        Math.max(0, Math.min(1, value)),
        this.ctx!.currentTime,
        0.02
      );
    }
  }

  setFilterFrequency(freq: number): void {
    if (this.filter) {
      this.filter.frequency.setTargetAtTime(freq, this.ctx!.currentTime, 0.02);
    }
  }

  setFilterQ(q: number): void {
    if (this.filter) {
      this.filter.Q.setTargetAtTime(q, this.ctx!.currentTime, 0.02);
    }
  }

  setDelayParams(delayTime: number, feedback: number, wet: number): void {
    // Rebuild delay with new params
    if (!this.ctx) return;
    const oldInput = this.delayEffect.input;
    const oldOutput = this.delayEffect.output;

    this.filter.disconnect();
    oldOutput.disconnect();

    this.delayEffect = createDelay(this.ctx, delayTime, feedback, wet);

    this.filter.connect(this.delayEffect.input);
    this.delayEffect.output.connect(this.compressor);

    // Cleanup old nodes
    try {
      oldInput.disconnect();
      oldOutput.disconnect();
    } catch (_) {
      // Already disconnected
    }
  }

  getAudioData(): AudioData {
    if (!this.analyser || !this.analyserL || !this.analyserR) {
      return {
        waveformL: new Float32Array(1024),
        waveformR: new Float32Array(1024),
        frequencyData: new Uint8Array(1024),
        amplitude: 0,
        bass: 0,
        mid: 0,
        high: 0,
      };
    }

    // Grab waveform data per channel
    this.analyserL.getFloatTimeDomainData(this.waveformL);
    this.analyserR.getFloatTimeDomainData(this.waveformR);

    // Grab frequency data from main analyser
    this.analyser.getByteFrequencyData(this.frequencyData);

    // Calculate overall amplitude from left channel
    let sumSquares = 0;
    for (let i = 0; i < this.waveformL.length; i++) {
      sumSquares += this.waveformL[i] * this.waveformL[i];
    }
    const amplitude = Math.sqrt(sumSquares / this.waveformL.length);

    // Calculate frequency band energies
    // Frequency resolution = sampleRate / fftSize
    // At 44100 Hz with fftSize 2048: ~21.5 Hz per bin
    const binCount = this.frequencyData.length;
    const sampleRate = this.ctx?.sampleRate ?? 44100;
    const binFreqWidth = sampleRate / 2048;

    // Bass: 20-250 Hz
    const bassEnd = Math.min(Math.floor(250 / binFreqWidth), binCount);
    let bassSum = 0;
    for (let i = 0; i < bassEnd; i++) {
      bassSum += this.frequencyData[i];
    }
    const bass = bassEnd > 0 ? bassSum / (bassEnd * 255) : 0;

    // Mid: 250-4000 Hz
    const midStart = bassEnd;
    const midEnd = Math.min(Math.floor(4000 / binFreqWidth), binCount);
    let midSum = 0;
    for (let i = midStart; i < midEnd; i++) {
      midSum += this.frequencyData[i];
    }
    const mid = midEnd - midStart > 0 ? midSum / ((midEnd - midStart) * 255) : 0;

    // High: 4000-20000 Hz
    const highStart = midEnd;
    const highEnd = Math.min(Math.floor(20000 / binFreqWidth), binCount);
    let highSum = 0;
    for (let i = highStart; i < highEnd; i++) {
      highSum += this.frequencyData[i];
    }
    const high = highEnd - highStart > 0 ? highSum / ((highEnd - highStart) * 255) : 0;

    return {
      waveformL: this.waveformL,
      waveformR: this.waveformR,
      frequencyData: this.frequencyData,
      amplitude,
      bass,
      mid,
      high,
    };
  }

  playSound(soundId: number): void {
    if (!this.ctx) return;

    // Resume context if needed
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }

    const time = this.ctx.currentTime;
    this.soundGenerator.play(this.ctx, this.masterGain, soundId, time);
  }

  playSoundAtTime(soundId: number, time: number): void {
    if (!this.ctx) return;
    this.soundGenerator.play(this.ctx, this.masterGain, soundId, time);
  }

  dispose(): void {
    if (this.ctx) {
      this.ctx.close();
      this.ctx = null;
    }
    AudioEngine.instance = null;
  }
}

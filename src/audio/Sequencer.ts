/**
 * Sequencer — 16-step pattern sequencer with AudioContext-based scheduling.
 *
 * Each track corresponds to a sound ID (0–26) and holds a 16-step boolean pattern.
 * The sequencer uses a lookahead scheduling model (setTimeout + AudioContext time)
 * for rock-solid timing.
 */

export type StepCallback = (soundId: number, step: number, time: number) => void;

export interface SequencerPattern {
  /** Map from soundId to array of 16 booleans (true = step active) */
  tracks: Map<number, boolean[]>;
}

export class Sequencer {
  // ─── constants ───────────────────────────────────────────────────

  static readonly STEPS = 16;
  static readonly MIN_BPM = 60;
  static readonly MAX_BPM = 300;

  // ─── state ───────────────────────────────────────────────────────

  private bpm: number = 125;
  private currentStep: number = 0;
  private isPlaying: boolean = false;
  private pattern: SequencerPattern = { tracks: new Map() };
  private onStep: StepCallback | null = null;

  // ─── scheduling internals ────────────────────────────────────────

  private ctx: AudioContext | null = null;
  private timerId: ReturnType<typeof setTimeout> | null = null;
  private nextStepTime: number = 0;
  private readonly scheduleAheadTime: number = 0.1; // seconds to look ahead
  private readonly schedulerInterval: number = 25;   // ms between scheduler calls

  // ─── public API ──────────────────────────────────────────────────

  /**
   * Set the AudioContext used for timing.
   */
  setContext(ctx: AudioContext): void {
    this.ctx = ctx;
  }

  /**
   * Register a callback that fires for every active step.
   * The callback receives (soundId, stepIndex, audioTime).
   */
  setStepCallback(cb: StepCallback): void {
    this.onStep = cb;
  }

  /**
   * Get current BPM.
   */
  getBpm(): number {
    return this.bpm;
  }

  /**
   * Set BPM (clamped to 60–300).
   */
  setBpm(bpm: number): void {
    this.bpm = Math.max(Sequencer.MIN_BPM, Math.min(Sequencer.MAX_BPM, bpm));
  }

  /**
   * Get the index of the step currently being played (0–15).
   */
  getCurrentStep(): number {
    return this.currentStep;
  }

  /**
   * Check if the sequencer is running.
   */
  getIsPlaying(): boolean {
    return this.isPlaying;
  }

  /**
   * Toggle a single step on/off for a given sound.
   * If the track does not yet exist it is created automatically.
   */
  toggleStep(soundId: number, step: number): boolean {
    if (step < 0 || step >= Sequencer.STEPS) return false;

    let track = this.pattern.tracks.get(soundId);
    if (!track) {
      track = new Array(Sequencer.STEPS).fill(false);
      this.pattern.tracks.set(soundId, track);
    }

    track[step] = !track[step];
    return track[step];
  }

  /**
   * Set a step to a specific value.
   */
  setStep(soundId: number, step: number, active: boolean): void {
    if (step < 0 || step >= Sequencer.STEPS) return;

    let track = this.pattern.tracks.get(soundId);
    if (!track) {
      track = new Array(Sequencer.STEPS).fill(false);
      this.pattern.tracks.set(soundId, track);
    }

    track[step] = active;
  }

  /**
   * Query whether a step is active.
   */
  isStepActive(soundId: number, step: number): boolean {
    const track = this.pattern.tracks.get(soundId);
    if (!track || step < 0 || step >= Sequencer.STEPS) return false;
    return track[step];
  }

  /**
   * Get the full pattern for a sound.
   * Returns a copy so the internal state cannot be mutated externally.
   */
  getTrack(soundId: number): boolean[] {
    const track = this.pattern.tracks.get(soundId);
    return track ? [...track] : new Array(Sequencer.STEPS).fill(false);
  }

  /**
   * Get all active sound IDs (tracks that have at least one active step).
   */
  getActiveTrackIds(): number[] {
    const ids: number[] = [];
    this.pattern.tracks.forEach((steps, id) => {
      if (steps.some(Boolean)) ids.push(id);
    });
    return ids;
  }

  /**
   * Clear a single track.
   */
  clearTrack(soundId: number): void {
    this.pattern.tracks.delete(soundId);
  }

  /**
   * Clear all patterns.
   */
  clearAll(): void {
    this.pattern.tracks.clear();
  }

  /**
   * Replace the entire pattern (e.g. for loading presets).
   */
  setPattern(pattern: SequencerPattern): void {
    this.pattern = pattern;
  }

  /**
   * Get a deep copy of the current pattern.
   */
  getPattern(): SequencerPattern {
    const copy: SequencerPattern = { tracks: new Map() };
    this.pattern.tracks.forEach((steps, id) => {
      copy.tracks.set(id, [...steps]);
    });
    return copy;
  }

  // ─── transport ───────────────────────────────────────────────────

  /**
   * Start playback from the current step.
   */
  start(): void {
    if (this.isPlaying || !this.ctx) return;

    this.isPlaying = true;
    this.nextStepTime = this.ctx.currentTime;
    this.scheduler();
  }

  /**
   * Stop playback and reset step to 0.
   */
  stop(): void {
    this.isPlaying = false;
    if (this.timerId !== null) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }
    this.currentStep = 0;
  }

  /**
   * Toggle play/stop.
   */
  toggle(): void {
    if (this.isPlaying) {
      this.stop();
    } else {
      this.start();
    }
  }

  // ─── scheduling internals ────────────────────────────────────────

  /**
   * Lookahead scheduler: schedules any steps that fall within the
   * lookahead window, then sets a timeout to call itself again.
   */
  private scheduler = (): void => {
    if (!this.isPlaying || !this.ctx) return;

    while (this.nextStepTime < this.ctx.currentTime + this.scheduleAheadTime) {
      this.scheduleStep(this.currentStep, this.nextStepTime);
      this.advanceStep();
    }

    this.timerId = setTimeout(this.scheduler, this.schedulerInterval);
  };

  /**
   * Fire the callback for every active sound at the given step.
   */
  private scheduleStep(step: number, time: number): void {
    this.pattern.tracks.forEach((steps, soundId) => {
      if (steps[step]) {
        this.onStep?.(soundId, step, time);
      }
    });
  }

  /**
   * Move to the next step and update nextStepTime based on BPM.
   * Each step is one 16th note: (60 / bpm / 4) seconds.
   */
  private advanceStep(): void {
    const secondsPerStep = 60.0 / this.bpm / 4;
    this.nextStepTime += secondsPerStep;
    this.currentStep = (this.currentStep + 1) % Sequencer.STEPS;
  }

  // ─── cleanup ─────────────────────────────────────────────────────

  dispose(): void {
    this.stop();
    this.onStep = null;
    this.ctx = null;
    this.clearAll();
  }
}

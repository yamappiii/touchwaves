/**
 * Audio effects utilities for the touchwaves audio engine.
 * All effects are purely built from Web Audio API nodes.
 */

/**
 * Create a BiquadFilterNode of the specified type.
 *
 * @param ctx  - AudioContext
 * @param type - Filter type: 'lowpass' | 'highpass' | 'bandpass'
 * @param freq - Cutoff / center frequency in Hz
 * @param Q    - Quality / resonance factor
 * @returns Configured BiquadFilterNode
 */
export function createFilter(
  ctx: AudioContext,
  type: BiquadFilterType,
  freq: number,
  Q: number,
): BiquadFilterNode {
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = freq;
  filter.Q.value = Q;
  return filter;
}

/**
 * Delay effect with feedback loop and dry/wet mix.
 *
 * Signal flow:
 *   input → dry → output
 *   input → delay → feedback (→ delay) → wet → output
 *
 * @param ctx       - AudioContext
 * @param delayTime - Delay time in seconds (0 – 1)
 * @param feedback  - Feedback gain (0 – <1, values ≥1 will self-oscillate)
 * @param wetLevel  - Wet mix level (0 – 1)
 * @returns Object with input and output GainNodes for connecting into a chain
 */
export function createDelay(
  ctx: AudioContext,
  delayTime: number,
  feedback: number,
  wetLevel: number,
): { input: GainNode; output: GainNode } {
  const input = ctx.createGain();
  input.gain.value = 1;

  const output = ctx.createGain();
  output.gain.value = 1;

  // Dry path
  const dry = ctx.createGain();
  dry.gain.value = 1;

  // Wet path
  const delay = ctx.createDelay(2); // max 2 seconds
  delay.delayTime.value = Math.max(0, Math.min(2, delayTime));

  const feedbackGain = ctx.createGain();
  feedbackGain.gain.value = Math.max(0, Math.min(0.95, feedback));

  const wet = ctx.createGain();
  wet.gain.value = Math.max(0, Math.min(1, wetLevel));

  // Tone control on feedback to prevent buildup of high frequencies
  const feedbackFilter = ctx.createBiquadFilter();
  feedbackFilter.type = 'lowpass';
  feedbackFilter.frequency.value = 4000;
  feedbackFilter.Q.value = 0.5;

  // Connections
  //   input → dry → output
  input.connect(dry);
  dry.connect(output);

  //   input → delay → wet → output
  //          delay → feedbackFilter → feedbackGain → delay (loop)
  input.connect(delay);
  delay.connect(wet);
  wet.connect(output);

  delay.connect(feedbackFilter);
  feedbackFilter.connect(feedbackGain);
  feedbackGain.connect(delay);

  return { input, output };
}

/**
 * Create a ConvolverNode with an algorithmically generated impulse response.
 * This produces a simple but usable reverb effect without any external audio files.
 *
 * The impulse response is generated as exponentially decaying white noise,
 * shaped by the duration and decay parameters. A pre-delay and early
 * reflections pattern adds a sense of space.
 *
 * @param ctx      - AudioContext
 * @param duration - Reverb tail duration in seconds (0.1 – 10)
 * @param decay    - Decay rate (0.1 – 100, higher = faster decay)
 * @returns Configured ConvolverNode
 */
export function createReverb(
  ctx: AudioContext,
  duration: number,
  decay: number,
): ConvolverNode {
  const sampleRate = ctx.sampleRate;
  const length = Math.ceil(sampleRate * Math.max(0.1, Math.min(10, duration)));
  const impulse = ctx.createBuffer(2, length, sampleRate);

  const clampedDecay = Math.max(0.1, Math.min(100, decay));

  for (let channel = 0; channel < 2; channel++) {
    const channelData = impulse.getChannelData(channel);

    for (let i = 0; i < length; i++) {
      const t = i / sampleRate;
      const noise = Math.random() * 2 - 1;

      // Exponential decay envelope
      const envelope = Math.exp(-t * clampedDecay);

      // Early reflections: slightly louder spikes in the first 80ms
      let earlyGain = 1.0;
      if (t < 0.08) {
        // Simulate discrete early reflections
        const reflectionTimes = [0.012, 0.025, 0.035, 0.048, 0.062, 0.075];
        for (const rt of reflectionTimes) {
          if (Math.abs(t - rt) < 0.001) {
            earlyGain = 1.8;
            break;
          }
        }
      }

      // Add slight stereo decorrelation by offsetting channels
      const stereoOffset = channel === 0 ? 1.0 : 0.95;

      channelData[i] = noise * envelope * earlyGain * stereoOffset;
    }
  }

  const convolver = ctx.createConvolver();
  convolver.buffer = impulse;

  return convolver;
}

/**
 * Helper: create a reverb send/return with dry/wet mix control.
 *
 * @param ctx      - AudioContext
 * @param duration - Reverb duration in seconds
 * @param decay    - Reverb decay rate
 * @param wetLevel - Wet mix (0 – 1)
 * @returns Object with input and output GainNodes
 */
export function createReverbSend(
  ctx: AudioContext,
  duration: number,
  decay: number,
  wetLevel: number,
): { input: GainNode; output: GainNode } {
  const input = ctx.createGain();
  input.gain.value = 1;

  const output = ctx.createGain();
  output.gain.value = 1;

  // Dry
  const dry = ctx.createGain();
  dry.gain.value = 1;

  // Wet
  const wet = ctx.createGain();
  wet.gain.value = Math.max(0, Math.min(1, wetLevel));

  const reverb = createReverb(ctx, duration, decay);

  // Connections
  input.connect(dry);
  dry.connect(output);

  input.connect(reverb);
  reverb.connect(wet);
  wet.connect(output);

  return { input, output };
}

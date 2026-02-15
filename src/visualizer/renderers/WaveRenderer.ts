import { Canvas2DRenderer } from '../Canvas2DEngine';
import { AudioData } from '../../constants/types';
import { neonHSL, cyclingHue } from '../../constants/colors';

/**
 * WaveRenderer: draws stereo waveform data as dramatic neon lines.
 *
 * Two-pass rendering per channel:
 *   1. Glow pass: wide shadowBlur with saturated neon color
 *   2. Core pass: thin bright line on top for crisp definition
 *
 * L channel rendered in the upper half, R in the lower half.
 * Colors cycle over time using the cycling hue utility.
 */
export class WaveRenderer implements Canvas2DRenderer {
  render(
    ctx: CanvasRenderingContext2D,
    audioData: AudioData,
    width: number,
    height: number,
    time: number,
    activeButtons: Set<number>
  ): void {
    const { waveformL, waveformR, amplitude, bass } = audioData;
    const timeSeconds = time / 1000;

    // Dynamic glow intensity reacts to bass
    const glowIntensity = 20 + bass * 40;

    // --- Left channel (upper half) ---
    const hueL = cyclingHue(timeSeconds, 0.15, 0);
    this.drawWaveform(
      ctx,
      waveformL,
      width,
      height * 0.35,
      height * 0.25,
      hueL,
      glowIntensity,
      amplitude
    );

    // --- Right channel (lower half) ---
    const hueR = cyclingHue(timeSeconds, 0.15, 180);
    this.drawWaveform(
      ctx,
      waveformR,
      width,
      height * 0.35,
      height * 0.75,
      hueR,
      glowIntensity,
      amplitude
    );

    // --- Center line accent ---
    ctx.save();
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.03 + amplitude * 0.05})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, height * 0.5);
    ctx.lineTo(width, height * 0.5);
    ctx.stroke();
    ctx.restore();
  }

  private drawWaveform(
    ctx: CanvasRenderingContext2D,
    waveform: Float32Array,
    width: number,
    waveHeight: number,
    centerY: number,
    hue: number,
    glowIntensity: number,
    amplitude: number
  ): void {
    const len = waveform.length;
    const step = width / len;

    // Build the path once, reuse for both passes
    const buildPath = () => {
      ctx.beginPath();
      for (let i = 0; i < len; i++) {
        const x = i * step;
        const y = centerY + waveform[i] * waveHeight * (1 + amplitude * 0.5);
        if (i === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
      }
    };

    // --- Pass 1: Glow ---
    ctx.save();
    ctx.shadowBlur = glowIntensity;
    ctx.shadowColor = neonHSL(hue, 100, 60);
    ctx.strokeStyle = neonHSL(hue, 100, 60);
    ctx.lineWidth = 3 + amplitude * 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    buildPath();
    ctx.stroke();
    ctx.restore();

    // --- Pass 2: Bright core ---
    ctx.save();
    ctx.shadowBlur = 4;
    ctx.shadowColor = neonHSL(hue, 80, 85);
    ctx.strokeStyle = neonHSL(hue, 30, 95);
    ctx.lineWidth = 1.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    buildPath();
    ctx.stroke();
    ctx.restore();
  }
}

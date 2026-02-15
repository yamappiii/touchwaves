import { Canvas2DRenderer } from '../Canvas2DEngine';
import { AudioData } from '../../constants/types';
import { neonHSL, cyclingHue } from '../../constants/colors';

/**
 * LissajousRenderer: maps L waveform to X axis and R waveform to Y axis,
 * creating hypnotic Lissajous patterns. Heavy neon glow and trailing
 * point opacity for persistence.
 */
export class LissajousRenderer implements Canvas2DRenderer {
  render(
    ctx: CanvasRenderingContext2D,
    audioData: AudioData,
    width: number,
    height: number,
    time: number,
    activeButtons: Set<number>
  ): void {
    const { waveformL, waveformR, amplitude, bass, mid } = audioData;
    const timeSeconds = time / 1000;
    const len = waveformL.length;

    const centerX = width * 0.5;
    const centerY = height * 0.5;
    // Scale to fill ~70% of the smaller dimension, expand with amplitude
    const scale = Math.min(width, height) * 0.35 * (1 + amplitude * 0.3);

    const baseHue = cyclingHue(timeSeconds, 0.1, 0);
    const glowStrength = 15 + bass * 50;

    // --- Draw the Lissajous curve as connected line segments ---
    // Use additive blending for that intense neon look
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // Glow pass
    ctx.shadowBlur = glowStrength;
    ctx.shadowColor = neonHSL(baseHue, 100, 60);
    ctx.strokeStyle = neonHSL(baseHue, 100, 55);
    ctx.lineWidth = 2 + amplitude * 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.beginPath();
    for (let i = 0; i < len; i++) {
      const x = centerX + waveformL[i] * scale;
      const y = centerY + waveformR[i] * scale;
      if (i === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    }
    ctx.stroke();

    // Bright core pass
    ctx.shadowBlur = 3;
    ctx.shadowColor = neonHSL(baseHue, 60, 90);
    ctx.strokeStyle = neonHSL(baseHue, 20, 95);
    ctx.lineWidth = 0.8;

    ctx.beginPath();
    for (let i = 0; i < len; i++) {
      const x = centerX + waveformL[i] * scale;
      const y = centerY + waveformR[i] * scale;
      if (i === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    }
    ctx.stroke();

    ctx.restore();

    // --- Glowing dot trail for extra drama ---
    // Sample every N points and draw glowing circles with varying opacity
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const dotInterval = Math.max(4, Math.floor(len / 120));

    for (let i = 0; i < len; i += dotInterval) {
      const x = centerX + waveformL[i] * scale;
      const y = centerY + waveformR[i] * scale;

      // Per-point hue shift for a rainbow trail
      const pointHue = baseHue + (i / len) * 120;
      const pointAlpha = 0.3 + (Math.abs(waveformL[i]) + Math.abs(waveformR[i])) * 0.5;
      const radius = 1.5 + mid * 3;

      ctx.shadowBlur = 10 + bass * 15;
      ctx.shadowColor = neonHSL(pointHue, 100, 60);
      ctx.fillStyle = neonHSL(pointHue, 100, 70);
      ctx.globalAlpha = Math.min(pointAlpha, 1);

      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // --- Subtle crosshair at center ---
    ctx.save();
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.04 + amplitude * 0.04})`;
    ctx.lineWidth = 0.5;
    ctx.setLineDash([4, 8]);

    ctx.beginPath();
    ctx.moveTo(centerX - 40, centerY);
    ctx.lineTo(centerX + 40, centerY);
    ctx.moveTo(centerX, centerY - 40);
    ctx.lineTo(centerX, centerY + 40);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }
}

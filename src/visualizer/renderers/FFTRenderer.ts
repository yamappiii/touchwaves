import { Canvas2DRenderer } from '../Canvas2DEngine';
import { AudioData } from '../../constants/types';
import { neonHSL, cyclingHue, NEON_PALETTE } from '../../constants/colors';

/**
 * FFTRenderer: frequency spectrum bars on a logarithmic scale.
 * Features gradient coloring per frequency, mirror effect (top & bottom),
 * and responsive bar count that adapts to canvas width.
 */
export class FFTRenderer implements Canvas2DRenderer {
  // Smoothed bar heights for silky animation
  private smoothedBars: Float32Array | null = null;

  render(
    ctx: CanvasRenderingContext2D,
    audioData: AudioData,
    width: number,
    height: number,
    time: number,
    activeButtons: Set<number>
  ): void {
    const { frequencyData, amplitude, bass } = audioData;
    const timeSeconds = time / 1000;
    const binCount = frequencyData.length;

    // Responsive bar count: roughly 1 bar per 6-8 pixels
    const barCount = Math.max(32, Math.min(128, Math.floor(width / 7)));
    const barWidth = (width / barCount) * 0.75;
    const barGap = (width / barCount) * 0.25;
    const halfHeight = height * 0.5;

    // Initialize or resize smoothed bars
    if (!this.smoothedBars || this.smoothedBars.length !== barCount) {
      this.smoothedBars = new Float32Array(barCount);
    }

    const baseHue = cyclingHue(timeSeconds, 0.08, 0);

    // Map frequency bins to bars using logarithmic distribution
    // This gives more resolution to lower frequencies (where music lives)
    for (let i = 0; i < barCount; i++) {
      const logIndex = this.logScale(i, barCount, binCount);
      const nextLogIndex = this.logScale(i + 1, barCount, binCount);

      // Average the bins that fall within this bar's range
      let sum = 0;
      let count = 0;
      const startBin = Math.floor(logIndex);
      const endBin = Math.min(Math.floor(nextLogIndex), binCount - 1);
      for (let b = startBin; b <= endBin; b++) {
        sum += frequencyData[b];
        count++;
      }
      const raw = count > 0 ? (sum / count) / 255 : 0;

      // Smooth with exponential decay
      const smoothing = 0.7;
      this.smoothedBars[i] = this.smoothedBars[i] * smoothing + raw * (1 - smoothing);
    }

    // --- Render bars ---
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    for (let i = 0; i < barCount; i++) {
      const barValue = this.smoothedBars[i];
      const barHeight = barValue * halfHeight * 0.9;
      const x = i * (barWidth + barGap) + barGap * 0.5;

      // Per-bar color: shift hue across the spectrum
      const hue = baseHue + (i / barCount) * 280;
      const glowColor = neonHSL(hue, 100, 55);
      const coreColor = neonHSL(hue, 80, 75);

      // --- Top half (upward from center) ---
      // Glow pass
      ctx.shadowBlur = 12 + barValue * 25;
      ctx.shadowColor = glowColor;

      // Create vertical gradient for each bar
      const gradient = ctx.createLinearGradient(x, halfHeight, x, halfHeight - barHeight);
      gradient.addColorStop(0, neonHSL(hue, 100, 45));
      gradient.addColorStop(0.5, coreColor);
      gradient.addColorStop(1, neonHSL(hue, 60, 90));

      ctx.fillStyle = gradient;
      ctx.fillRect(x, halfHeight - barHeight, barWidth, barHeight);

      // --- Bottom half (mirrored, slightly dimmer) ---
      ctx.globalAlpha = 0.6;
      const mirrorGradient = ctx.createLinearGradient(x, halfHeight, x, halfHeight + barHeight);
      mirrorGradient.addColorStop(0, neonHSL(hue, 100, 45));
      mirrorGradient.addColorStop(0.5, coreColor);
      mirrorGradient.addColorStop(1, neonHSL(hue, 60, 90));

      ctx.fillStyle = mirrorGradient;
      ctx.fillRect(x, halfHeight, barWidth, barHeight * 0.7);
      ctx.globalAlpha = 1;

      // Peak dot: bright neon dot at the top of each bar
      if (barValue > 0.05) {
        ctx.shadowBlur = 8;
        ctx.shadowColor = neonHSL(hue, 80, 90);
        ctx.fillStyle = neonHSL(hue, 30, 95);
        ctx.fillRect(x, halfHeight - barHeight - 3, barWidth, 2);
      }
    }

    ctx.restore();

    // --- Center line ---
    ctx.save();
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.06 + bass * 0.1})`;
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(0, halfHeight);
    ctx.lineTo(width, halfHeight);
    ctx.stroke();
    ctx.restore();
  }

  /**
   * Logarithmic mapping: maps a linear bar index to a frequency bin index.
   * This gives more visual space to lower frequencies.
   */
  private logScale(index: number, totalBars: number, totalBins: number): number {
    // Map [0..totalBars] to [0..totalBins] with logarithmic curve
    const minLog = Math.log(1);
    const maxLog = Math.log(totalBins);
    const scale = (maxLog - minLog) / totalBars;
    return Math.exp(minLog + scale * index);
  }
}

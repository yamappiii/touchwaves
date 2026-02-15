import { Canvas2DRenderer } from '../Canvas2DEngine';
import { AudioData } from '../../constants/types';
import { neonHSL, cyclingHue } from '../../constants/colors';

export class FFTRenderer implements Canvas2DRenderer {
  private smoothedBars: Float32Array | null = null;

  render(
    ctx: CanvasRenderingContext2D,
    audioData: AudioData,
    width: number,
    height: number,
    time: number,
    _activeButtons: Set<number>
  ): void {
    const { frequencyData, bass } = audioData;
    const timeSeconds = time / 1000;
    const binCount = frequencyData.length;

    const barCount = Math.max(24, Math.min(64, Math.floor(width / 12)));
    const barWidth = (width / barCount) * 0.75;
    const barGap = (width / barCount) * 0.25;
    const halfHeight = height * 0.5;

    if (!this.smoothedBars || this.smoothedBars.length !== barCount) {
      this.smoothedBars = new Float32Array(barCount);
    }

    const baseHue = cyclingHue(timeSeconds, 0.08, 0);

    for (let i = 0; i < barCount; i++) {
      const logIndex = this.logScale(i, barCount, binCount);
      const nextLogIndex = this.logScale(i + 1, barCount, binCount);
      let sum = 0;
      let count = 0;
      const startBin = Math.floor(logIndex);
      const endBin = Math.min(Math.floor(nextLogIndex), binCount - 1);
      for (let b = startBin; b <= endBin; b++) { sum += frequencyData[b]; count++; }
      const raw = count > 0 ? (sum / count) / 255 : 0;
      this.smoothedBars[i] = this.smoothedBars[i] * 0.7 + raw * 0.3;
    }

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    for (let i = 0; i < barCount; i++) {
      const barValue = this.smoothedBars[i];
      if (barValue < 0.01) continue;
      const barHeight = barValue * halfHeight * 0.9;
      const x = i * (barWidth + barGap) + barGap * 0.5;
      const hue = baseHue + (i / barCount) * 280;

      // Top half
      ctx.fillStyle = neonHSL(hue, 100, 50 + barValue * 30);
      ctx.globalAlpha = 0.7 + barValue * 0.3;
      ctx.fillRect(x, halfHeight - barHeight, barWidth, barHeight);

      // Mirror (dimmer)
      ctx.globalAlpha = 0.3 + barValue * 0.2;
      ctx.fillRect(x, halfHeight, barWidth, barHeight * 0.5);
    }

    ctx.restore();
  }

  private logScale(index: number, totalBars: number, totalBins: number): number {
    const minLog = Math.log(1);
    const maxLog = Math.log(totalBins);
    const scale = (maxLog - minLog) / totalBars;
    return Math.exp(minLog + scale * index);
  }
}

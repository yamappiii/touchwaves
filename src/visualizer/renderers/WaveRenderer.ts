import { Canvas2DRenderer } from '../Canvas2DEngine';
import { AudioData } from '../../constants/types';
import { neonHSL, cyclingHue } from '../../constants/colors';

export class WaveRenderer implements Canvas2DRenderer {
  render(
    ctx: CanvasRenderingContext2D,
    audioData: AudioData,
    width: number,
    height: number,
    time: number,
    _activeButtons: Set<number>
  ): void {
    const { waveformL, waveformR, amplitude } = audioData;
    const timeSeconds = time / 1000;

    const hueL = cyclingHue(timeSeconds, 0.15, 0);
    this.drawWaveform(ctx, waveformL, width, height * 0.35, height * 0.25, hueL, amplitude);

    const hueR = cyclingHue(timeSeconds, 0.15, 180);
    this.drawWaveform(ctx, waveformR, width, height * 0.35, height * 0.75, hueR, amplitude);
  }

  private drawWaveform(
    ctx: CanvasRenderingContext2D,
    waveform: Float32Array,
    width: number,
    waveHeight: number,
    centerY: number,
    hue: number,
    amplitude: number
  ): void {
    const len = waveform.length;
    // Sample every 4th point for performance
    const skip = 4;
    const step = width / (len / skip);

    // Glow pass — thick semi-transparent line, no shadowBlur
    ctx.beginPath();
    for (let i = 0, x = 0; i < len; i += skip, x += step) {
      const y = centerY + waveform[i] * waveHeight * (1 + amplitude * 0.5);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = neonHSL(hue, 100, 60);
    ctx.lineWidth = 4 + amplitude * 3;
    ctx.globalAlpha = 0.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Core pass — thin bright line
    ctx.strokeStyle = neonHSL(hue, 30, 92);
    ctx.lineWidth = 1.5;
    ctx.globalAlpha = 1;
    ctx.stroke();
  }
}

import { Canvas2DRenderer } from '../Canvas2DEngine';
import { AudioData } from '../../constants/types';
import { neonHSL, cyclingHue } from '../../constants/colors';

export class LissajousRenderer implements Canvas2DRenderer {
  render(
    ctx: CanvasRenderingContext2D,
    audioData: AudioData,
    width: number,
    height: number,
    time: number,
    _activeButtons: Set<number>
  ): void {
    const { waveformL, waveformR, amplitude, bass } = audioData;
    const timeSeconds = time / 1000;
    const len = waveformL.length;

    const centerX = width * 0.5;
    const centerY = height * 0.5;
    const scale = Math.min(width, height) * 0.35 * (1 + amplitude * 0.3);
    const baseHue = cyclingHue(timeSeconds, 0.1, 0);
    const skip = 4;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // Glow pass — thick semi-transparent
    ctx.beginPath();
    for (let i = 0; i < len; i += skip) {
      const x = centerX + waveformL[i] * scale;
      const y = centerY + waveformR[i] * scale;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = neonHSL(baseHue, 100, 55);
    ctx.lineWidth = 3 + amplitude * 2;
    ctx.globalAlpha = 0.35;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Core pass
    ctx.strokeStyle = neonHSL(baseHue, 20, 92);
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.9;
    ctx.stroke();

    ctx.restore();
  }
}

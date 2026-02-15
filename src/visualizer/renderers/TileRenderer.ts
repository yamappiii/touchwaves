import { Canvas2DRenderer } from '../Canvas2DEngine';
import { AudioData } from '../../constants/types';
import { neonHSL, cyclingHue } from '../../constants/colors';

export class TileRenderer implements Canvas2DRenderer {
  private readonly cols = 12;
  private readonly rows = 8;
  private tileEnergy: Float32Array;

  constructor() {
    this.tileEnergy = new Float32Array(this.cols * this.rows);
  }

  render(
    ctx: CanvasRenderingContext2D,
    audioData: AudioData,
    width: number,
    height: number,
    time: number,
    _activeButtons: Set<number>
  ): void {
    const { frequencyData } = audioData;
    const timeSeconds = time / 1000;
    const binCount = frequencyData.length;

    const tileW = width / this.cols;
    const tileH = height / this.rows;
    const baseHue = cyclingHue(timeSeconds, 0.06, 0);

    for (let col = 0; col < this.cols; col++) {
      const freqIndex = Math.floor((col / this.cols) * binCount * 0.7);
      const freqValue = frequencyData[Math.min(freqIndex, binCount - 1)] / 255;

      for (let row = 0; row < this.rows; row++) {
        const idx = row * this.cols + col;
        const centerDist = Math.abs(row - this.rows * 0.5) / (this.rows * 0.5);
        const wave = Math.sin(timeSeconds * 2 + col * 0.4 + row * 0.3) * 0.5 + 0.5;
        const targetEnergy = freqValue * (1 - centerDist * 0.5) * (0.5 + wave * 0.5);

        const current = this.tileEnergy[idx];
        this.tileEnergy[idx] = targetEnergy > current
          ? current + (targetEnergy - current) * 0.3
          : current + (targetEnergy - current) * 0.08;
      }
    }

    ctx.save();
    for (let col = 0; col < this.cols; col++) {
      for (let row = 0; row < this.rows; row++) {
        const idx = row * this.cols + col;
        const energy = this.tileEnergy[idx];
        if (energy < 0.02) continue;

        const x = col * tileW;
        const y = row * tileH;
        const hue = baseHue + col * 20 + row * 10;

        const scale = 0.3 + energy * 0.7;
        const innerW = tileW * scale;
        const innerH = tileH * scale;
        const offsetX = (tileW - innerW) * 0.5;
        const offsetY = (tileH - innerH) * 0.5;

        ctx.globalAlpha = 0.15 + energy * 0.85;
        ctx.fillStyle = neonHSL(hue, 90, 50 + energy * 30);
        ctx.fillRect(x + offsetX, y + offsetY, innerW, innerH);
      }
    }
    ctx.restore();
  }
}

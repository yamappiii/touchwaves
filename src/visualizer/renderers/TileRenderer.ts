import { Canvas2DRenderer } from '../Canvas2DEngine';
import { AudioData } from '../../constants/types';
import { neonHSL, cyclingHue, NEON_PALETTE } from '../../constants/colors';

/**
 * TileRenderer: a 16x12 grid of tiles where each tile's brightness
 * and scale respond to frequency data. Dramatic neon color mapping
 * with smooth per-tile animations.
 */
export class TileRenderer implements Canvas2DRenderer {
  private readonly cols = 16;
  private readonly rows = 12;
  // Smoothed energy per tile for fluid animation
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
    activeButtons: Set<number>
  ): void {
    const { frequencyData, amplitude, bass, mid, high } = audioData;
    const timeSeconds = time / 1000;
    const binCount = frequencyData.length;

    const tileW = width / this.cols;
    const tileH = height / this.rows;
    const baseHue = cyclingHue(timeSeconds, 0.06, 0);

    // Map frequency data to the grid columns, and distribute
    // vertically using a wave pattern for visual interest
    for (let col = 0; col < this.cols; col++) {
      // Each column maps to a slice of the frequency spectrum
      const freqIndex = Math.floor((col / this.cols) * binCount * 0.7);
      const freqValue = frequencyData[Math.min(freqIndex, binCount - 1)] / 255;

      for (let row = 0; row < this.rows; row++) {
        const idx = row * this.cols + col;

        // Vertical falloff: tiles near the center row get more energy
        const centerDist = Math.abs(row - this.rows * 0.5) / (this.rows * 0.5);
        // Wave propagation based on time
        const wave = Math.sin(timeSeconds * 2 + col * 0.4 + row * 0.3) * 0.5 + 0.5;
        const targetEnergy = freqValue * (1 - centerDist * 0.5) * (0.5 + wave * 0.5);

        // Smooth with asymmetric attack/release
        const current = this.tileEnergy[idx];
        if (targetEnergy > current) {
          this.tileEnergy[idx] = current + (targetEnergy - current) * 0.3; // fast attack
        } else {
          this.tileEnergy[idx] = current + (targetEnergy - current) * 0.08; // slow release
        }
      }
    }

    // --- Render tiles ---
    ctx.save();

    for (let col = 0; col < this.cols; col++) {
      for (let row = 0; row < this.rows; row++) {
        const idx = row * this.cols + col;
        const energy = this.tileEnergy[idx];

        if (energy < 0.01) continue; // Skip nearly invisible tiles

        const x = col * tileW;
        const y = row * tileH;

        // Per-tile hue varies by position and time
        const hue = baseHue + col * 15 + row * 8 + Math.sin(timeSeconds + col) * 20;

        // Scale: tiles "pop" outward with energy
        const scale = 0.3 + energy * 0.7;
        const innerW = tileW * scale;
        const innerH = tileH * scale;
        const offsetX = (tileW - innerW) * 0.5;
        const offsetY = (tileH - innerH) * 0.5;

        // Glow strength scales with energy
        ctx.shadowBlur = 8 + energy * 30;
        ctx.shadowColor = neonHSL(hue, 100, 55);

        // Fill with neon color, alpha based on energy
        ctx.globalAlpha = 0.15 + energy * 0.85;
        ctx.fillStyle = neonHSL(hue, 90, 50 + energy * 30);

        // Rounded rectangle
        const radius = 2 + energy * 4;
        this.roundRect(ctx, x + offsetX, y + offsetY, innerW, innerH, radius);
        ctx.fill();

        // Bright edge highlight on high-energy tiles
        if (energy > 0.5) {
          ctx.strokeStyle = neonHSL(hue, 50, 90);
          ctx.lineWidth = 0.5 + energy;
          ctx.globalAlpha = (energy - 0.5) * 2;
          this.roundRect(ctx, x + offsetX, y + offsetY, innerW, innerH, radius);
          ctx.stroke();
        }
      }
    }

    ctx.restore();

    // --- Subtle grid overlay for structure ---
    ctx.save();
    ctx.strokeStyle = `rgba(255, 255, 255, 0.02)`;
    ctx.lineWidth = 0.5;
    for (let col = 1; col < this.cols; col++) {
      ctx.beginPath();
      ctx.moveTo(col * tileW, 0);
      ctx.lineTo(col * tileW, height);
      ctx.stroke();
    }
    for (let row = 1; row < this.rows; row++) {
      ctx.beginPath();
      ctx.moveTo(0, row * tileH);
      ctx.lineTo(width, row * tileH);
      ctx.stroke();
    }
    ctx.restore();
  }

  private roundRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
  ): void {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }
}

import { Canvas2DRenderer } from '../Canvas2DEngine';
import { AudioData } from '../../constants/types';
import { neonHSL, cyclingHue } from '../../constants/colors';

export class TextRenderer implements Canvas2DRenderer {
  private readonly text = 'touch:waves';
  private lastBass = 0;
  private glitchActive = false;
  private glitchTimer = 0;
  private glitchIntensity = 0;

  render(
    ctx: CanvasRenderingContext2D,
    audioData: AudioData,
    width: number,
    height: number,
    time: number,
    _activeButtons: Set<number>
  ): void {
    const { waveformL, amplitude, bass, mid } = audioData;
    const timeSeconds = time / 1000;

    const bassRise = bass - this.lastBass;
    this.lastBass = bass;
    if (bassRise > 0.15 && !this.glitchActive) {
      this.glitchActive = true;
      this.glitchTimer = 120;
      this.glitchIntensity = Math.min(bassRise * 3, 1);
    }
    if (this.glitchActive) {
      this.glitchTimer -= 16.667;
      if (this.glitchTimer <= 0) { this.glitchActive = false; this.glitchIntensity = 0; }
    }

    const baseHue = cyclingHue(timeSeconds, 0.12, 0);
    const baseFontSize = Math.min(width * 0.1, height * 0.18, 140);
    const fontSize = baseFontSize * (1 + bass * 0.1);
    const fontFamily = '"Courier New", monospace';

    ctx.save();
    ctx.font = `bold ${fontSize}px ${fontFamily}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const fullText = this.text;
    const metrics = ctx.measureText(fullText);
    const totalWidth = metrics.width;
    const startX = (width - totalWidth) * 0.5;
    const centerY = height * 0.5;

    // Measure character positions
    const charPositions: number[] = [];
    let cumWidth = 0;
    for (let i = 0; i < fullText.length; i++) {
      const cw = ctx.measureText(fullText[i]).width;
      charPositions.push(startX + cumWidth + cw * 0.5);
      cumWidth += cw;
    }

    // Per-character render
    for (let i = 0; i < fullText.length; i++) {
      const waveIndex = Math.floor((i / fullText.length) * waveformL.length);
      const waveValue = waveformL[waveIndex] || 0;

      let dy = waveValue * fontSize * 0.35;
      let dx = 0;
      if (this.glitchActive) {
        dx = (Math.random() - 0.5) * fontSize * 0.2 * this.glitchIntensity;
        dy += (Math.random() - 0.5) * fontSize * 0.15 * this.glitchIntensity;
      }

      const charHue = baseHue + i * 25;
      const x = charPositions[i] + dx;
      const y = centerY + dy;

      // Glow: thick semi-transparent
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = neonHSL(charHue, 100, 55);
      ctx.fillText(fullText[i], x, y);

      // Core: bright
      ctx.globalAlpha = 1;
      ctx.fillStyle = neonHSL(charHue, 20, 92);
      ctx.fillText(fullText[i], x, y);
    }

    // Subtitle
    ctx.font = `${Math.floor(fontSize * 0.15)}px ${fontFamily}`;
    ctx.globalAlpha = 0.2 + mid * 0.3;
    ctx.fillStyle = neonHSL(baseHue + 180, 70, 70);
    ctx.fillText('audio visualizer', width * 0.5, centerY + fontSize * 0.65);

    ctx.restore();
  }
}

import { Canvas2DRenderer } from '../Canvas2DEngine';
import { AudioData } from '../../constants/types';
import { neonHSL, cyclingHue } from '../../constants/colors';

/**
 * TextRenderer: renders "touch:waves" text using canvas fillText,
 * with waveform-driven deformation, beat-reactive glitch effects,
 * and dramatic neon glow styling.
 */
export class TextRenderer implements Canvas2DRenderer {
  private readonly text = 'touch:waves';
  private beatAccumulator = 0;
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
    activeButtons: Set<number>
  ): void {
    const { waveformL, amplitude, bass, mid, high } = audioData;
    const timeSeconds = time / 1000;

    // --- Beat detection for glitch trigger ---
    const bassRise = bass - this.lastBass;
    this.lastBass = bass;
    if (bassRise > 0.15 && !this.glitchActive) {
      this.glitchActive = true;
      this.glitchTimer = 150; // ms of glitch
      this.glitchIntensity = Math.min(bassRise * 3, 1);
    }
    if (this.glitchActive) {
      this.glitchTimer -= 16.667; // approximate frame time
      if (this.glitchTimer <= 0) {
        this.glitchActive = false;
        this.glitchIntensity = 0;
      }
    }

    const baseHue = cyclingHue(timeSeconds, 0.12, 0);

    // Font size responsive to canvas, with bass pulse
    const baseFontSize = Math.min(width * 0.12, height * 0.2, 160);
    const fontSize = baseFontSize * (1 + bass * 0.15);
    const fontFamily = '"Courier New", "Fira Code", monospace';

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // --- Waveform-deformed text: render each character individually ---
    const fullText = this.text;
    ctx.font = `bold ${fontSize}px ${fontFamily}`;
    const metrics = ctx.measureText(fullText);
    const totalWidth = metrics.width;
    const startX = (width - totalWidth) * 0.5;
    const centerY = height * 0.5;

    // Measure individual character widths for positioning
    const charWidths: number[] = [];
    const charPositions: number[] = [];
    let cumWidth = 0;
    for (let i = 0; i < fullText.length; i++) {
      const cw = ctx.measureText(fullText[i]).width;
      charPositions.push(startX + cumWidth + cw * 0.5);
      charWidths.push(cw);
      cumWidth += cw;
    }

    // Render each character with waveform-based vertical offset
    for (let i = 0; i < fullText.length; i++) {
      const char = fullText[i];
      const cx = charPositions[i];

      // Sample waveform at position corresponding to character index
      const waveIndex = Math.floor((i / fullText.length) * waveformL.length);
      const waveValue = waveformL[waveIndex] || 0;

      // Vertical displacement from waveform
      let dy = waveValue * fontSize * 0.4;
      // Horizontal jitter during glitch
      let dx = 0;

      if (this.glitchActive) {
        dx = (Math.random() - 0.5) * fontSize * 0.3 * this.glitchIntensity;
        dy += (Math.random() - 0.5) * fontSize * 0.2 * this.glitchIntensity;
      }

      const charHue = baseHue + i * 25;
      const x = cx + dx;
      const y = centerY + dy;

      ctx.save();
      ctx.textAlign = 'center';

      // --- Glow layer 1: wide outer glow ---
      ctx.shadowBlur = 30 + amplitude * 30;
      ctx.shadowColor = neonHSL(charHue, 100, 55);
      ctx.fillStyle = neonHSL(charHue, 100, 55);
      ctx.font = `bold ${fontSize}px ${fontFamily}`;
      ctx.fillText(char, x, y);

      // --- Glow layer 2: tighter glow ---
      ctx.shadowBlur = 10 + amplitude * 10;
      ctx.shadowColor = neonHSL(charHue, 80, 75);
      ctx.fillStyle = neonHSL(charHue, 70, 75);
      ctx.fillText(char, x, y);

      // --- Core: bright white-ish text ---
      ctx.shadowBlur = 2;
      ctx.shadowColor = neonHSL(charHue, 40, 95);
      ctx.fillStyle = neonHSL(charHue, 20, 95);
      ctx.fillText(char, x, y);

      ctx.restore();
    }

    // --- Glitch: RGB split / slice artifacts ---
    if (this.glitchActive && this.glitchIntensity > 0.3) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = this.glitchIntensity * 0.4;

      // Red channel offset
      ctx.fillStyle = `rgba(255, 0, 50, 0.3)`;
      ctx.font = `bold ${fontSize}px ${fontFamily}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const offsetX = (Math.random() - 0.5) * 20 * this.glitchIntensity;
      const offsetY = (Math.random() - 0.5) * 10 * this.glitchIntensity;
      ctx.fillText(fullText, width * 0.5 + offsetX, centerY + offsetY);

      // Cyan channel offset (opposite direction)
      ctx.fillStyle = `rgba(0, 255, 255, 0.3)`;
      ctx.fillText(fullText, width * 0.5 - offsetX, centerY - offsetY);

      // Horizontal slice displacement
      const sliceCount = Math.floor(3 + Math.random() * 4);
      for (let s = 0; s < sliceCount; s++) {
        const sliceY = centerY - fontSize * 0.6 + Math.random() * fontSize * 1.2;
        const sliceH = 2 + Math.random() * (fontSize * 0.15);
        const sliceDx = (Math.random() - 0.5) * 30 * this.glitchIntensity;

        ctx.save();
        ctx.beginPath();
        ctx.rect(0, sliceY, width, sliceH);
        ctx.clip();
        ctx.fillStyle = neonHSL(baseHue + Math.random() * 60, 100, 60);
        ctx.globalAlpha = this.glitchIntensity * 0.2;
        ctx.fillText(fullText, width * 0.5 + sliceDx, centerY);
        ctx.restore();
      }

      ctx.restore();
    }

    // --- Scanline overlay for retro feel ---
    ctx.save();
    ctx.globalAlpha = 0.03 + amplitude * 0.02;
    for (let sy = 0; sy < height; sy += 3) {
      ctx.fillStyle = 'rgba(0, 0, 0, 1)';
      ctx.fillRect(0, sy, width, 1);
    }
    ctx.restore();

    // --- Subtitle pulsing ---
    ctx.save();
    ctx.font = `${Math.floor(fontSize * 0.15)}px ${fontFamily}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.globalAlpha = 0.2 + mid * 0.4;
    ctx.shadowBlur = 8;
    ctx.shadowColor = neonHSL(baseHue + 180, 100, 60);
    ctx.fillStyle = neonHSL(baseHue + 180, 70, 70);
    ctx.fillText('audio visualizer', width * 0.5, centerY + fontSize * 0.65);
    ctx.restore();

    ctx.restore();
  }
}

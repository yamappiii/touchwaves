import { AudioData } from '../constants/types';

/**
 * Renderer interface: every visualization mode must implement this.
 */
export interface Canvas2DRenderer {
  render(
    ctx: CanvasRenderingContext2D,
    audioData: AudioData,
    width: number,
    height: number,
    time: number,
    activeButtons: Set<number>
  ): void;
}

export type VisualizationMode = 'wave' | 'lissajous' | 'fft' | 'tile' | 'text';

/**
 * Canvas2DEngine manages the active visualization mode, applies
 * afterimage (persistence/trail) effects, and handles smooth
 * cross-fade transitions between modes.
 */
export class Canvas2DEngine {
  private renderers: Map<VisualizationMode, Canvas2DRenderer> = new Map();
  private currentMode: VisualizationMode = 'wave';
  private previousMode: VisualizationMode | null = null;
  private transitionProgress: number = 1; // 1 = fully transitioned
  private transitionDuration: number = 800; // ms
  private transitionStartTime: number = 0;
  private afterimageAlpha: number = 0.08;

  /**
   * Register a renderer for a given visualization mode.
   */
  registerRenderer(mode: VisualizationMode, renderer: Canvas2DRenderer): void {
    this.renderers.set(mode, renderer);
  }

  /**
   * Switch to a new visualization mode with a smooth cross-fade.
   */
  setMode(mode: VisualizationMode, time: number = performance.now()): void {
    if (mode === this.currentMode) return;
    if (!this.renderers.has(mode)) return;

    this.previousMode = this.currentMode;
    this.currentMode = mode;
    this.transitionProgress = 0;
    this.transitionStartTime = time;
  }

  getMode(): VisualizationMode {
    return this.currentMode;
  }

  /**
   * Set the afterimage trail strength.
   * Lower alpha = longer trails. 0 = infinite trail, 1 = no trail.
   */
  setAfterimageAlpha(alpha: number): void {
    this.afterimageAlpha = Math.max(0, Math.min(1, alpha));
  }

  /**
   * Main render call. Should be invoked once per animation frame.
   */
  render(
    ctx: CanvasRenderingContext2D,
    audioData: AudioData,
    width: number,
    height: number,
    time: number,
    activeButtons: Set<number>
  ): void {
    // --- Afterimage effect ---
    // Instead of clearing the canvas, draw a semi-transparent black rect
    // over the entire canvas. This creates persistence/trail effects.
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = `rgba(0, 0, 0, ${this.afterimageAlpha})`;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();

    // --- Update transition ---
    if (this.transitionProgress < 1) {
      const elapsed = time - this.transitionStartTime;
      this.transitionProgress = Math.min(elapsed / this.transitionDuration, 1);
      // Smooth ease-in-out
      this.transitionProgress = this.easeInOutCubic(this.transitionProgress);
    }

    // --- Render ---
    const currentRenderer = this.renderers.get(this.currentMode);
    const previousRenderer = this.previousMode
      ? this.renderers.get(this.previousMode)
      : null;

    if (this.transitionProgress < 1 && previousRenderer && previousRenderer !== currentRenderer) {
      // Cross-fade: render the outgoing mode with decreasing opacity
      ctx.save();
      ctx.globalAlpha = 1 - this.transitionProgress;
      previousRenderer.render(ctx, audioData, width, height, time, activeButtons);
      ctx.restore();

      // Render the incoming mode with increasing opacity
      ctx.save();
      ctx.globalAlpha = this.transitionProgress;
      currentRenderer?.render(ctx, audioData, width, height, time, activeButtons);
      ctx.restore();
    } else {
      // No transition, render current mode at full opacity
      ctx.save();
      ctx.globalAlpha = 1;
      currentRenderer?.render(ctx, audioData, width, height, time, activeButtons);
      ctx.restore();

      // Clear previous mode reference once transition is complete
      if (this.transitionProgress >= 1) {
        this.previousMode = null;
      }
    }
  }

  private easeInOutCubic(t: number): number {
    return t < 0.5
      ? 4 * t * t * t
      : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }
}

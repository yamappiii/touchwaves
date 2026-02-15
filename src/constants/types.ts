export interface AudioData {
  waveformL: Float32Array;
  waveformR: Float32Array;
  frequencyData: Uint8Array;
  amplitude: number;
  bass: number;
  mid: number;
  high: number;
}

export type VisualizationMode = 'wave' | 'lissajous' | 'fft' | 'tile' | 'text' | '3d';

export interface Canvas2DRenderer {
  render(
    ctx: CanvasRenderingContext2D,
    audioData: AudioData,
    width: number,
    height: number,
    time: number,
    activeButtons: Set<number>,
  ): void;
}

export interface InteractionState {
  activeButtons: Set<number>;
  lastTriggerTime: number;
  intensity: number;
}

export type SoundCategory = 'drum' | 'bass' | 'lead' | 'pad' | 'fx';

export interface SoundDefinition {
  id: number;
  name: string;
  category: SoundCategory;
  color: string;
  params: Record<string, number | string>;
}

export interface SequencerPattern {
  bpm: number;
  steps: number;
  tracks: Map<number, boolean[]>;
}

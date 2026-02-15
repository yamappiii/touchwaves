import { SoundDefinition } from './types';
import { NEON_PALETTE } from './colors';

export const SOUND_DEFINITIONS: SoundDefinition[] = [
  // Row 0: Drums (9 sounds)
  { id: 0, name: 'Kick', category: 'drum', color: NEON_PALETTE[0], params: { freq: 150, decay: 0.5, pitchDecay: 0.3 } },
  { id: 1, name: 'Snare', category: 'drum', color: NEON_PALETTE[1], params: { freq: 200, noiseDecay: 0.2, toneDecay: 0.1 } },
  { id: 2, name: 'HiHat', category: 'drum', color: NEON_PALETTE[2], params: { freq: 6000, decay: 0.08 } },
  { id: 3, name: 'Clap', category: 'drum', color: NEON_PALETTE[3], params: { freq: 1000, decay: 0.15, spread: 0.03 } },
  { id: 4, name: 'Rim', category: 'drum', color: NEON_PALETTE[4], params: { freq: 800, decay: 0.05 } },
  { id: 5, name: 'Tom', category: 'drum', color: NEON_PALETTE[5], params: { freq: 200, decay: 0.3, pitchDecay: 0.15 } },
  { id: 6, name: 'Shaker', category: 'drum', color: NEON_PALETTE[6], params: { freq: 8000, decay: 0.1 } },
  { id: 7, name: 'Cowbell', category: 'drum', color: NEON_PALETTE[7], params: { freq: 560, decay: 0.2 } },
  { id: 8, name: 'Crash', category: 'drum', color: NEON_PALETTE[8], params: { freq: 5000, decay: 1.0 } },

  // Row 1: Bass (4) + Lead/Melody (5)
  { id: 9, name: 'SubBass', category: 'bass', color: NEON_PALETTE[0], params: { freq: 55, waveform: 'sine', decay: 0.8 } },
  { id: 10, name: 'SynthBass', category: 'bass', color: NEON_PALETTE[1], params: { freq: 82, waveform: 'sawtooth', filterFreq: 800, decay: 0.4 } },
  { id: 11, name: 'DistBass', category: 'bass', color: NEON_PALETTE[2], params: { freq: 65, waveform: 'square', distortion: 20, decay: 0.5 } },
  { id: 12, name: 'Pizz', category: 'bass', color: NEON_PALETTE[3], params: { freq: 110, decay: 0.15 } },
  { id: 13, name: 'SynthLead', category: 'lead', color: NEON_PALETTE[4], params: { freq: 440, waveform: 'sawtooth', decay: 0.6 } },
  { id: 14, name: 'FMLead', category: 'lead', color: NEON_PALETTE[5], params: { freq: 440, modRatio: 2, modIndex: 5, decay: 0.5 } },
  { id: 15, name: 'PWMLead', category: 'lead', color: NEON_PALETTE[6], params: { freq: 330, pwmRate: 4, decay: 0.6 } },
  { id: 16, name: 'Bell', category: 'lead', color: NEON_PALETTE[7], params: { freq: 880, modRatio: 3.5, modIndex: 10, decay: 2.0 } },
  { id: 17, name: 'Pluck', category: 'lead', color: NEON_PALETTE[8], params: { freq: 523, decay: 0.2, filterDecay: 0.1 } },

  // Row 2: Pad/Texture (5) + FX (4)
  { id: 18, name: 'Pad', category: 'pad', color: NEON_PALETTE[0], params: { freq: 220, detune: 8, voices: 4, attack: 0.3, decay: 2.0 } },
  { id: 19, name: 'Strings', category: 'pad', color: NEON_PALETTE[1], params: { freq: 330, detune: 12, voices: 6, attack: 0.5, decay: 2.5 } },
  { id: 20, name: 'Noise', category: 'pad', color: NEON_PALETTE[2], params: { filterFreq: 2000, filterQ: 5, decay: 1.0 } },
  { id: 21, name: 'Drone', category: 'pad', color: NEON_PALETTE[3], params: { freq: 110, harmonics: 8, decay: 3.0 } },
  { id: 22, name: 'Atmos', category: 'pad', color: NEON_PALETTE[4], params: { freq: 440, modRate: 0.5, decay: 3.0 } },
  { id: 23, name: 'Sweep', category: 'fx', color: NEON_PALETTE[5], params: { startFreq: 100, endFreq: 8000, duration: 1.0 } },
  { id: 24, name: 'Riser', category: 'fx', color: NEON_PALETTE[6], params: { startFreq: 200, endFreq: 4000, duration: 1.5 } },
  { id: 25, name: 'Impact', category: 'fx', color: NEON_PALETTE[7], params: { freq: 60, noiseAmount: 0.8, decay: 1.0 } },
  { id: 26, name: 'Arp', category: 'lead', color: NEON_PALETTE[8], params: { freq: 440, steps: 4, rate: 8, decay: 0.8 } },
];

export const GRID_ROWS = 3;
export const GRID_COLS = 9;
export const TOTAL_SOUNDS = GRID_ROWS * GRID_COLS;

'use client';

import React from 'react';
import { NEON_COLORS } from '../constants/colors';

export type DisplayMode = 'wave' | 'lissajous' | 'fft' | 'tile' | 'text' | '3d';

interface ModeSelectorProps {
  currentMode: DisplayMode;
  onModeChange: (mode: DisplayMode) => void;
}

const MODES: { key: DisplayMode; label: string }[] = [
  { key: 'wave', label: 'Wave' },
  { key: 'lissajous', label: 'Lissajous' },
  { key: 'fft', label: 'FFT' },
  { key: 'tile', label: 'Tile' },
  { key: 'text', label: 'Text' },
  { key: '3d', label: '3D' },
];

export default function ModeSelector({ currentMode, onModeChange }: ModeSelectorProps) {
  return (
    <div
      style={{
        display: 'flex',
        gap: '4px',
        flexWrap: 'wrap',
        justifyContent: 'center',
        padding: '4px 8px',
      }}
    >
      {MODES.map((mode) => {
        const isActive = currentMode === mode.key;
        return (
          <button
            key={mode.key}
            onClick={() => onModeChange(mode.key)}
            style={{
              padding: '4px 12px',
              border: `1px solid ${isActive ? NEON_COLORS.cyan : 'rgba(255,255,255,0.2)'}`,
              borderRadius: '4px',
              background: isActive ? `${NEON_COLORS.cyan}22` : 'transparent',
              color: isActive ? NEON_COLORS.cyan : 'rgba(255,255,255,0.5)',
              fontSize: '11px',
              fontFamily: 'var(--font-geist-mono), monospace',
              cursor: 'pointer',
              outline: 'none',
              transition: 'all 0.15s',
              textTransform: 'uppercase',
              letterSpacing: '0.5px',
            }}
          >
            {mode.label}
          </button>
        );
      })}
    </div>
  );
}

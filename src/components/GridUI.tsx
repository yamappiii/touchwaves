'use client';

import React, { useCallback, useRef } from 'react';
import { SOUND_DEFINITIONS } from '../constants/sounds';
import { getButtonColor } from '../constants/colors';

const COLS = 3;
const ROWS = 9;

interface GridUIProps {
  onTrigger: (soundId: number) => void;
  activeButtons: Set<number>;
}

export default function GridUI({ onTrigger, activeButtons }: GridUIProps) {
  const touchedIds = useRef<Map<number, number>>(new Map());

  const handlePointerDown = useCallback(
    (e: React.PointerEvent, soundId: number) => {
      e.preventDefault();
      touchedIds.current.set(e.pointerId, soundId);
      onTrigger(soundId);
    },
    [onTrigger],
  );

  const handlePointerUp = useCallback((e: React.PointerEvent) => {
    touchedIds.current.delete(e.pointerId);
  }, []);

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        display: 'grid',
        gridTemplateColumns: `repeat(${COLS}, 1fr)`,
        gridTemplateRows: `repeat(${ROWS}, 1fr)`,
      }}
    >
      {SOUND_DEFINITIONS.map((sound) => {
        const isActive = activeButtons.has(sound.id);
        const color = getButtonColor(sound.id);
        return (
          <button
            key={sound.id}
            onPointerDown={(e) => handlePointerDown(e, sound.id)}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            style={{
              position: 'relative',
              border: 'none',
              background: isActive
                ? `radial-gradient(circle, ${color}30 0%, transparent 70%)`
                : 'transparent',
              color: isActive ? color : 'rgba(255,255,255,0.15)',
              fontSize: '11px',
              fontFamily: 'var(--font-geist-mono), monospace',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              outline: 'none',
              WebkitTapHighlightColor: 'transparent',
              touchAction: 'manipulation',
              transition: 'background 0.15s',
              borderRight: '1px solid rgba(255,255,255,0.05)',
              borderBottom: '1px solid rgba(255,255,255,0.05)',
            }}
          >
            {sound.name}
          </button>
        );
      })}
    </div>
  );
}

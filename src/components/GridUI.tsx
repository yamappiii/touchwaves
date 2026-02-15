'use client';

import React, { useCallback, useRef } from 'react';
import { SOUND_DEFINITIONS, GRID_ROWS, GRID_COLS } from '../constants/sounds';
import { getButtonColor } from '../constants/colors';

interface GridUIProps {
  onTrigger: (soundId: number) => void;
  activeButtons: Set<number>;
}

export default function GridUI({ onTrigger, activeButtons }: GridUIProps) {
  const touchedIds = useRef<Map<number, number>>(new Map());

  const handlePointerDown = useCallback(
    (e: React.PointerEvent, soundId: number) => {
      e.preventDefault();
      (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
      touchedIds.current.set(e.pointerId, soundId);
      onTrigger(soundId);
    },
    [onTrigger],
  );

  const handlePointerUp = useCallback(
    (e: React.PointerEvent) => {
      touchedIds.current.delete(e.pointerId);
    },
    [],
  );

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: `repeat(${GRID_COLS}, 1fr)`,
        gridTemplateRows: `repeat(${GRID_ROWS}, 1fr)`,
        gap: '4px',
        width: '100%',
        maxWidth: '800px',
        padding: '8px',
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
              aspectRatio: '1',
              border: `2px solid ${isActive ? color : 'rgba(255,255,255,0.15)'}`,
              borderRadius: '8px',
              background: isActive
                ? `radial-gradient(circle, ${color}33 0%, ${color}11 70%, transparent 100%)`
                : 'rgba(255,255,255,0.03)',
              color: isActive ? color : 'rgba(255,255,255,0.5)',
              fontSize: '10px',
              fontFamily: 'var(--font-geist-mono), monospace',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '2px',
              transition: 'border-color 0.1s, background 0.1s, box-shadow 0.1s',
              boxShadow: isActive
                ? `0 0 12px ${color}66, inset 0 0 8px ${color}22`
                : 'none',
              outline: 'none',
              WebkitTapHighlightColor: 'transparent',
              touchAction: 'manipulation',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {sound.name}
          </button>
        );
      })}
    </div>
  );
}

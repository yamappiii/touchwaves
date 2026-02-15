'use client';

import React, { useState, useCallback, useEffect, useRef } from 'react';
import GridUI from '../components/GridUI';
import ModeSelector, { DisplayMode } from '../components/ModeSelector';
import VisualizerCanvas from '../components/VisualizerCanvas';
import ParticleCanvas from '../components/ParticleCanvas';
import { AudioEngine } from '../audio/AudioEngine';
import { Sequencer } from '../audio/Sequencer';
import { AudioData } from '../constants/types';

export default function Home() {
  const [mode, setMode] = useState<DisplayMode>('wave');
  const [activeButtons, setActiveButtons] = useState<Set<number>>(new Set());
  const [initialized, setInitialized] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [bpm, setBpm] = useState(125);
  const [currentStep, setCurrentStep] = useState(0);
  const [recording, setRecording] = useState(false);

  const engineRef = useRef<AudioEngine | null>(null);
  const sequencerRef = useRef<Sequencer | null>(null);
  const activeTimersRef = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());
  const stepIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Initialize audio on first interaction
  const initAudio = useCallback(async () => {
    if (initialized) return;

    const engine = AudioEngine.getInstance();
    await engine.init();
    engineRef.current = engine;

    const seq = new Sequencer();
    const ctx = engine.getContext();
    if (ctx) {
      seq.setContext(ctx);
    }
    seq.setStepCallback((soundId, _step, time) => {
      engine.playSoundAtTime(soundId, time);
      flashButton(soundId);
    });
    sequencerRef.current = seq;

    setInitialized(true);
  }, [initialized]);

  const flashButton = useCallback((soundId: number) => {
    setActiveButtons((prev) => {
      const next = new Set(prev);
      next.add(soundId);
      return next;
    });

    // Clear previous timer for this button
    const existing = activeTimersRef.current.get(soundId);
    if (existing) clearTimeout(existing);

    const timer = setTimeout(() => {
      setActiveButtons((prev) => {
        const next = new Set(prev);
        next.delete(soundId);
        return next;
      });
      activeTimersRef.current.delete(soundId);
    }, 150);

    activeTimersRef.current.set(soundId, timer);
  }, []);

  const handleTrigger = useCallback(
    async (soundId: number) => {
      await initAudio();
      const engine = engineRef.current;
      if (!engine) return;

      engine.playSound(soundId);
      flashButton(soundId);

      // If recording, add to sequencer at current step
      if (recording && sequencerRef.current) {
        const seq = sequencerRef.current;
        const step = seq.getCurrentStep();
        seq.setStep(soundId, step, true);
      }
    },
    [initAudio, flashButton, recording],
  );

  const getAudioData = useCallback((): AudioData => {
    const engine = engineRef.current;
    if (!engine) {
      return {
        waveformL: new Float32Array(2048),
        waveformR: new Float32Array(2048),
        frequencyData: new Uint8Array(1024),
        amplitude: 0,
        bass: 0,
        mid: 0,
        high: 0,
      };
    }
    return engine.getAudioData();
  }, []);

  const toggleSequencer = useCallback(async () => {
    await initAudio();
    const seq = sequencerRef.current;
    if (!seq) return;

    if (seq.getIsPlaying()) {
      seq.stop();
      setIsPlaying(false);
      if (stepIntervalRef.current) {
        clearInterval(stepIntervalRef.current);
        stepIntervalRef.current = null;
      }
    } else {
      seq.setBpm(bpm);
      seq.start();
      setIsPlaying(true);
      // Update step display
      stepIntervalRef.current = setInterval(() => {
        setCurrentStep(seq.getCurrentStep());
      }, 50);
    }
  }, [initAudio, bpm]);

  const handleBpmChange = useCallback((newBpm: number) => {
    setBpm(newBpm);
    if (sequencerRef.current) {
      sequencerRef.current.setBpm(newBpm);
    }
  }, []);

  const clearPattern = useCallback(() => {
    if (sequencerRef.current) {
      sequencerRef.current.clearAll();
    }
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (stepIntervalRef.current) {
        clearInterval(stepIntervalRef.current);
      }
      activeTimersRef.current.forEach((timer) => clearTimeout(timer));
    };
  }, []);

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: '#000',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      {/* Visualizer layer */}
      <div style={{ position: 'absolute', inset: 0, zIndex: 0 }}>
        <VisualizerCanvas
          getAudioData={getAudioData}
          mode={mode === '3d' ? 'wave' : mode}
          activeButtons={activeButtons}
          active={initialized}
        />
        <ParticleCanvas
          getAudioData={getAudioData}
          active={initialized}
          visible={mode === '3d'}
        />
      </div>

      {/* UI layer */}
      <div
        style={{
          position: 'relative',
          zIndex: 1,
          display: 'flex',
          flexDirection: 'column',
          height: '100%',
          pointerEvents: 'none',
        }}
      >
        {/* Top bar: title + mode selector */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '8px 12px',
            pointerEvents: 'auto',
            flexWrap: 'wrap',
            gap: '4px',
          }}
        >
          <h1
            style={{
              fontSize: '14px',
              fontFamily: 'var(--font-geist-mono), monospace',
              color: 'rgba(255,255,255,0.6)',
              margin: 0,
              letterSpacing: '2px',
            }}
          >
            touch:waves
          </h1>
          <ModeSelector currentMode={mode} onModeChange={setMode} />
        </div>

        {/* Spacer to push grid to bottom */}
        <div style={{ flex: 1 }} />

        {/* Sequencer controls */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            padding: '4px 12px',
            pointerEvents: 'auto',
          }}
        >
          <button
            onClick={toggleSequencer}
            style={{
              padding: '4px 16px',
              border: `1px solid ${isPlaying ? '#FF10F0' : 'rgba(255,255,255,0.2)'}`,
              borderRadius: '4px',
              background: isPlaying ? '#FF10F022' : 'transparent',
              color: isPlaying ? '#FF10F0' : 'rgba(255,255,255,0.5)',
              fontSize: '11px',
              fontFamily: 'var(--font-geist-mono), monospace',
              cursor: 'pointer',
              outline: 'none',
            }}
          >
            {isPlaying ? 'STOP' : 'PLAY'}
          </button>

          <button
            onClick={() => setRecording(!recording)}
            style={{
              padding: '4px 12px',
              border: `1px solid ${recording ? '#FF073A' : 'rgba(255,255,255,0.2)'}`,
              borderRadius: '4px',
              background: recording ? '#FF073A22' : 'transparent',
              color: recording ? '#FF073A' : 'rgba(255,255,255,0.5)',
              fontSize: '11px',
              fontFamily: 'var(--font-geist-mono), monospace',
              cursor: 'pointer',
              outline: 'none',
            }}
          >
            REC
          </button>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              color: 'rgba(255,255,255,0.4)',
              fontSize: '11px',
              fontFamily: 'var(--font-geist-mono), monospace',
            }}
          >
            <button
              onClick={() => handleBpmChange(Math.max(60, bpm - 5))}
              style={{
                background: 'transparent',
                border: '1px solid rgba(255,255,255,0.15)',
                borderRadius: '3px',
                color: 'rgba(255,255,255,0.5)',
                padding: '2px 6px',
                cursor: 'pointer',
                fontSize: '11px',
                outline: 'none',
              }}
            >
              -
            </button>
            <span style={{ minWidth: '45px', textAlign: 'center' }}>{bpm} BPM</span>
            <button
              onClick={() => handleBpmChange(Math.min(300, bpm + 5))}
              style={{
                background: 'transparent',
                border: '1px solid rgba(255,255,255,0.15)',
                borderRadius: '3px',
                color: 'rgba(255,255,255,0.5)',
                padding: '2px 6px',
                cursor: 'pointer',
                fontSize: '11px',
                outline: 'none',
              }}
            >
              +
            </button>
          </div>

          <button
            onClick={clearPattern}
            style={{
              padding: '4px 12px',
              border: '1px solid rgba(255,255,255,0.15)',
              borderRadius: '4px',
              background: 'transparent',
              color: 'rgba(255,255,255,0.4)',
              fontSize: '11px',
              fontFamily: 'var(--font-geist-mono), monospace',
              cursor: 'pointer',
              outline: 'none',
            }}
          >
            CLR
          </button>

          {isPlaying && (
            <div
              style={{
                display: 'flex',
                gap: '2px',
                alignItems: 'center',
              }}
            >
              {Array.from({ length: 16 }, (_, i) => (
                <div
                  key={i}
                  style={{
                    width: '4px',
                    height: i === currentStep ? '12px' : '6px',
                    background: i === currentStep ? '#00FFFF' : 'rgba(255,255,255,0.15)',
                    borderRadius: '1px',
                    transition: 'height 0.05s',
                  }}
                />
              ))}
            </div>
          )}
        </div>

        {/* Grid */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'center',
            padding: '4px 4px 12px',
            pointerEvents: 'auto',
          }}
        >
          <GridUI onTrigger={handleTrigger} activeButtons={activeButtons} />
        </div>
      </div>

      {/* Start overlay */}
      {!initialized && (
        <div
          onClick={initAudio}
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 10,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'rgba(0,0,0,0.8)',
            cursor: 'pointer',
          }}
        >
          <div style={{ textAlign: 'center' }}>
            <h1
              style={{
                fontSize: '36px',
                fontFamily: 'var(--font-geist-mono), monospace',
                color: '#00FFFF',
                marginBottom: '16px',
                letterSpacing: '4px',
              }}
            >
              touch:waves
            </h1>
            <p
              style={{
                fontSize: '14px',
                color: 'rgba(255,255,255,0.5)',
                fontFamily: 'var(--font-geist-mono), monospace',
              }}
            >
              TAP TO START
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

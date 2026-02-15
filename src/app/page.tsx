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

  const initAudio = useCallback(async () => {
    if (initialized) return;
    const engine = AudioEngine.getInstance();
    await engine.init();
    engineRef.current = engine;

    const seq = new Sequencer();
    const ctx = engine.getContext();
    if (ctx) seq.setContext(ctx);
    seq.setStepCallback((soundId, _step, time) => {
      engine.playSoundAtTime(soundId, time);
      flashButton(soundId);
    });
    sequencerRef.current = seq;
    setInitialized(true);
  }, [initialized]);

  const flashButton = useCallback((soundId: number) => {
    setActiveButtons((prev) => new Set(prev).add(soundId));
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
      engineRef.current?.playSound(soundId);
      flashButton(soundId);
      if (recording && sequencerRef.current) {
        sequencerRef.current.setStep(soundId, sequencerRef.current.getCurrentStep(), true);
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
        amplitude: 0, bass: 0, mid: 0, high: 0,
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
      if (stepIntervalRef.current) { clearInterval(stepIntervalRef.current); stepIntervalRef.current = null; }
    } else {
      seq.setBpm(bpm);
      seq.start();
      setIsPlaying(true);
      stepIntervalRef.current = setInterval(() => setCurrentStep(seq.getCurrentStep()), 50);
    }
  }, [initAudio, bpm]);

  const handleBpmChange = useCallback((newBpm: number) => {
    setBpm(newBpm);
    sequencerRef.current?.setBpm(newBpm);
  }, []);

  const clearPattern = useCallback(() => { sequencerRef.current?.clearAll(); }, []);

  useEffect(() => {
    return () => {
      if (stepIntervalRef.current) clearInterval(stepIntervalRef.current);
      activeTimersRef.current.forEach((timer) => clearTimeout(timer));
    };
  }, []);

  const ctrlStyle: React.CSSProperties = {
    padding: '3px 10px',
    border: '1px solid rgba(255,255,255,0.2)',
    borderRadius: '3px',
    background: 'rgba(0,0,0,0.4)',
    color: 'rgba(255,255,255,0.5)',
    fontSize: '10px',
    fontFamily: 'var(--font-geist-mono), monospace',
    cursor: 'pointer',
    outline: 'none',
    backdropFilter: 'blur(4px)',
  };

  return (
    <div style={{ position: 'fixed', inset: 0, background: '#000', overflow: 'hidden' }}>
      {/* z=0: Visualizer */}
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

      {/* z=1: Full-screen touch grid */}
      <div style={{ position: 'absolute', inset: 0, zIndex: 1 }}>
        <GridUI onTrigger={handleTrigger} activeButtons={activeButtons} />
      </div>

      {/* z=2: Top-left controls (small, non-intrusive) */}
      <div
        style={{
          position: 'absolute',
          top: 8,
          left: 8,
          zIndex: 2,
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          pointerEvents: 'auto',
        }}
      >
        <span
          style={{
            fontSize: '12px',
            fontFamily: 'var(--font-geist-mono), monospace',
            color: 'rgba(255,255,255,0.4)',
            letterSpacing: '1px',
            marginRight: '4px',
          }}
        >
          touch:waves
        </span>
        <ModeSelector currentMode={mode} onModeChange={setMode} />
      </div>

      {/* z=2: Bottom-center sequencer controls */}
      <div
        style={{
          position: 'absolute',
          bottom: 8,
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 2,
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          pointerEvents: 'auto',
        }}
      >
        <button
          onClick={toggleSequencer}
          style={{
            ...ctrlStyle,
            borderColor: isPlaying ? '#FF10F0' : undefined,
            color: isPlaying ? '#FF10F0' : undefined,
          }}
        >
          {isPlaying ? 'STOP' : 'PLAY'}
        </button>
        <button
          onClick={() => setRecording(!recording)}
          style={{
            ...ctrlStyle,
            borderColor: recording ? '#FF073A' : undefined,
            color: recording ? '#FF073A' : undefined,
          }}
        >
          REC
        </button>
        <button onClick={() => handleBpmChange(Math.max(60, bpm - 5))} style={ctrlStyle}>-</button>
        <span style={{ fontSize: '10px', color: 'rgba(255,255,255,0.4)', fontFamily: 'var(--font-geist-mono), monospace', minWidth: '40px', textAlign: 'center' }}>
          {bpm}
        </span>
        <button onClick={() => handleBpmChange(Math.min(300, bpm + 5))} style={ctrlStyle}>+</button>
        <button onClick={clearPattern} style={ctrlStyle}>CLR</button>
        {isPlaying && (
          <div style={{ display: 'flex', gap: '2px', alignItems: 'center', marginLeft: '4px' }}>
            {Array.from({ length: 16 }, (_, i) => (
              <div
                key={i}
                style={{
                  width: '3px',
                  height: i === currentStep ? '10px' : '4px',
                  background: i === currentStep ? '#00FFFF' : 'rgba(255,255,255,0.15)',
                  borderRadius: '1px',
                  transition: 'height 0.05s',
                }}
              />
            ))}
          </div>
        )}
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
            background: 'rgba(0,0,0,0.85)',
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

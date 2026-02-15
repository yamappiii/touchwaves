'use client';

import React, { useRef, useEffect } from 'react';
import { AudioData } from '../constants/types';
import { ThreeEngine } from '../visualizer/ThreeEngine';

interface ParticleCanvasProps {
  getAudioData: () => AudioData;
  active: boolean;
  visible: boolean;
}

export default function ParticleCanvas({
  getAudioData,
  active,
  visible,
}: ParticleCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<ThreeEngine | null>(null);
  const rafRef = useRef<number>(0);
  const initRef = useRef(false);

  // Initialize Three.js engine
  useEffect(() => {
    if (!visible || initRef.current) return;

    const container = containerRef.current;
    if (!container) return;

    let engine: ThreeEngine | null = null;

    const initEngine = async () => {
      engine = new ThreeEngine();
      await engine.init(container);
      engineRef.current = engine;
      initRef.current = true;
    };

    initEngine();

    return () => {
      if (engine) {
        engine.dispose();
        engineRef.current = null;
        initRef.current = false;
      }
    };
  }, [visible]);

  // Handle resize
  useEffect(() => {
    if (!visible) return;

    const handleResize = () => {
      const engine = engineRef.current;
      if (engine) {
        engine.resize(window.innerWidth, window.innerHeight);
      }
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [visible]);

  // Animation loop
  useEffect(() => {
    if (!active || !visible) return;

    const animate = (time: number) => {
      const engine = engineRef.current;
      if (!engine) {
        rafRef.current = requestAnimationFrame(animate);
        return;
      }

      const audioData = getAudioData();
      engine.update(audioData, time / 1000);

      rafRef.current = requestAnimationFrame(animate);
    };

    rafRef.current = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(rafRef.current);
  }, [active, visible, getAudioData]);

  return (
    <div
      ref={containerRef}
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        display: visible ? 'block' : 'none',
      }}
    />
  );
}

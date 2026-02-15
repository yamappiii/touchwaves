'use client';

import React, { useRef, useEffect, useCallback } from 'react';
import { AudioData } from '../constants/types';
import { Canvas2DEngine } from '../visualizer/Canvas2DEngine';
import type { VisualizationMode } from '../visualizer/Canvas2DEngine';
import { WaveRenderer } from '../visualizer/renderers/WaveRenderer';
import { LissajousRenderer } from '../visualizer/renderers/LissajousRenderer';
import { FFTRenderer } from '../visualizer/renderers/FFTRenderer';
import { TileRenderer } from '../visualizer/renderers/TileRenderer';
import { TextRenderer } from '../visualizer/renderers/TextRenderer';

interface VisualizerCanvasProps {
  getAudioData: () => AudioData;
  mode: VisualizationMode | '3d';
  activeButtons: Set<number>;
  active: boolean;
}

export default function VisualizerCanvas({
  getAudioData,
  mode,
  activeButtons,
  active,
}: VisualizerCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<Canvas2DEngine | null>(null);
  const rafRef = useRef<number>(0);

  // Initialize engine once
  useEffect(() => {
    const engine = new Canvas2DEngine();
    engine.registerRenderer('wave', new WaveRenderer());
    engine.registerRenderer('lissajous', new LissajousRenderer());
    engine.registerRenderer('fft', new FFTRenderer());
    engine.registerRenderer('tile', new TileRenderer());
    engine.registerRenderer('text', new TextRenderer());
    engineRef.current = engine;
  }, []);

  // Update mode
  useEffect(() => {
    if (engineRef.current && mode !== '3d') {
      engineRef.current.setMode(mode as VisualizationMode);
    }
  }, [mode]);

  // Handle resize with DPI
  const handleResize = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.scale(dpr, dpr);
    }
  }, []);

  useEffect(() => {
    handleResize();
    const observer = new ResizeObserver(handleResize);
    if (canvasRef.current) {
      observer.observe(canvasRef.current);
    }
    return () => observer.disconnect();
  }, [handleResize]);

  // Animation loop
  useEffect(() => {
    if (!active || mode === '3d') return;

    const animate = (time: number) => {
      const canvas = canvasRef.current;
      const engine = engineRef.current;
      if (!canvas || !engine) return;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const rect = canvas.getBoundingClientRect();
      const audioData = getAudioData();
      engine.render(ctx, audioData, rect.width, rect.height, time, activeButtons);

      rafRef.current = requestAnimationFrame(animate);
    };

    rafRef.current = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(rafRef.current);
  }, [active, mode, getAudioData, activeButtons]);

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        display: mode === '3d' ? 'none' : 'block',
      }}
    />
  );
}

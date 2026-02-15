import { useCallback, useRef } from 'react';
import { AudioData } from '../constants/types';

/**
 * Hook that extracts AudioData from an AnalyserNode.
 * Reuses typed arrays across calls for zero-allocation rendering.
 * Calculates band amplitudes: bass (20-250Hz), mid (250-4kHz), high (4kHz+).
 */
export function useAudioAnalyser(analyserNode: AnalyserNode | null, sampleRate: number = 44100) {
  // Persistent buffers to avoid GC pressure during rendering
  const waveformBufferL = useRef<Float32Array<ArrayBuffer> | null>(null);
  const waveformBufferR = useRef<Float32Array<ArrayBuffer> | null>(null);
  const frequencyBuffer = useRef<Uint8Array<ArrayBuffer> | null>(null);

  const getAudioData = useCallback((): AudioData => {
    // Return silent data if no analyser is connected
    if (!analyserNode) {
      return createSilentData();
    }

    const fftSize = analyserNode.fftSize;
    const frequencyBinCount = analyserNode.frequencyBinCount;

    // Lazily allocate or resize buffers
    if (!waveformBufferL.current || waveformBufferL.current.length !== fftSize) {
      waveformBufferL.current = new Float32Array(fftSize);
    }
    if (!waveformBufferR.current || waveformBufferR.current.length !== fftSize) {
      waveformBufferR.current = new Float32Array(fftSize);
    }
    if (!frequencyBuffer.current || frequencyBuffer.current.length !== frequencyBinCount) {
      frequencyBuffer.current = new Uint8Array(frequencyBinCount);
    }

    // Pull current data from the analyser
    analyserNode.getFloatTimeDomainData(waveformBufferL.current);
    analyserNode.getByteFrequencyData(frequencyBuffer.current);

    // For stereo: if we only have one analyser, derive R from L with a slight offset
    // This produces a convincing stereo spread for visualization
    const halfLen = Math.floor(fftSize / 2);
    for (let i = 0; i < fftSize; i++) {
      waveformBufferR.current[i] = waveformBufferL.current[(i + halfLen) % fftSize];
    }

    // Calculate frequency band amplitudes
    const binWidth = sampleRate / fftSize; // Hz per bin
    const bassEnd = Math.floor(250 / binWidth);
    const midEnd = Math.floor(4000 / binWidth);

    let bassSum = 0;
    let midSum = 0;
    let highSum = 0;
    let bassCount = 0;
    let midCount = 0;
    let highCount = 0;

    for (let i = 0; i < frequencyBinCount; i++) {
      const value = frequencyBuffer.current[i] / 255;
      if (i < bassEnd) {
        bassSum += value;
        bassCount++;
      } else if (i < midEnd) {
        midSum += value;
        midCount++;
      } else {
        highSum += value;
        highCount++;
      }
    }

    const bass = bassCount > 0 ? bassSum / bassCount : 0;
    const mid = midCount > 0 ? midSum / midCount : 0;
    const high = highCount > 0 ? highSum / highCount : 0;

    // Overall amplitude from waveform RMS
    let rms = 0;
    for (let i = 0; i < fftSize; i++) {
      const sample = waveformBufferL.current[i];
      rms += sample * sample;
    }
    rms = Math.sqrt(rms / fftSize);

    return {
      waveformL: waveformBufferL.current,
      waveformR: waveformBufferR.current,
      frequencyData: frequencyBuffer.current,
      amplitude: Math.min(rms * 2, 1), // Normalize and clamp
      bass,
      mid,
      high,
    };
  }, [analyserNode, sampleRate]);

  return getAudioData;
}

function createSilentData(): AudioData {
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

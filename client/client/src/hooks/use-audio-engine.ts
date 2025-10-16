/*
  Simple WebAudio engine to play PCM S16LE mono frames pushed from WebSocket.
  This module maintains a singleton audio context and scheduling state so that
  multiple components can interact with the same engine.
*/

import { useMemo, useState } from "react";

type EngineState = {
  audioContext: AudioContext | null;
  gainNode: GainNode | null;
  nextStartTime: number; // in seconds (AudioContext time)
  isStarted: boolean;
  isMuted: boolean;
  volume: number; // 0-100
};

let engineState: EngineState = {
  audioContext: null,
  gainNode: null,
  nextStartTime: 0,
  isStarted: false,
  isMuted: false,
  volume: 75,
};

function ensureContext(): void {
  if (!engineState.audioContext) {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const gain = ctx.createGain();
    gain.gain.value = engineState.isMuted ? 0 : engineState.volume / 100;
    gain.connect(ctx.destination);
    engineState.audioContext = ctx;
    engineState.gainNode = gain;
    engineState.nextStartTime = ctx.currentTime;
  }
}

function base64ToInt16Array(b64: string): Int16Array {
  const binary = atob(b64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) bytes[i] = binary.charCodeAt(i);
  // Interpret as little-endian 16-bit signed
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const samples = new Int16Array(len / 2);
  for (let i = 0; i < samples.length; i++) {
    samples[i] = view.getInt16(i * 2, true);
  }
  return samples;
}

export function useAudioEngine() {
  // Expose reactive flags for UI; values are read from the singleton
  const [isStarted, setIsStarted] = useState(engineState.isStarted);
  const [isMuted, setIsMuted] = useState(engineState.isMuted);
  const [volume, setVolume] = useState(engineState.volume);

  const api = useMemo(() => {
    return {
      start: async () => {
        ensureContext();
        if (!engineState.audioContext) return;
        if (engineState.audioContext.state === "suspended") {
          await engineState.audioContext.resume();
        }
        engineState.isStarted = true;
        setIsStarted(true);
      },
      stop: async () => {
        if (engineState.audioContext) {
          await engineState.audioContext.suspend();
        }
        engineState.isStarted = false;
        setIsStarted(false);
      },
      setMuted: (muted: boolean) => {
        ensureContext();
        engineState.isMuted = muted;
        if (engineState.gainNode) {
          engineState.gainNode.gain.value = muted ? 0 : engineState.volume / 100;
        }
        setIsMuted(muted);
      },
      setVolume: (newVolume: number) => {
        const clamped = Math.max(0, Math.min(100, Math.round(newVolume)));
        ensureContext();
        engineState.volume = clamped;
        if (engineState.gainNode && !engineState.isMuted) {
          engineState.gainNode.gain.value = clamped / 100;
        }
        setVolume(clamped);
      },
      enqueuePCM16Chunk: (base64Data: string, sampleRate: number, _channels: number) => {
        // Currently we only handle mono; if stereo provided, downmix by taking left channel
        ensureContext();
        const ctx = engineState.audioContext!;
        const gain = engineState.gainNode!;

        if (!engineState.isStarted) {
          // Drop frames if not started; UI must call start() after gesture
          return;
        }

        const int16 = base64ToInt16Array(base64Data);
        const totalSamples = int16.length;

        // Convert Int16 -> Float32 (-1..1)
        const audioBuffer = ctx.createBuffer(1, totalSamples, sampleRate);
        const channelData = audioBuffer.getChannelData(0);
        for (let i = 0; i < totalSamples; i++) {
          channelData[i] = int16[i] / 32768;
        }

        const source = ctx.createBufferSource();
        source.buffer = audioBuffer;
        source.connect(gain);

        // Keep at least ~50ms headroom; drop if queue is too long (>1s)
        const now = ctx.currentTime;
        const startAt = Math.max(now + 0.05, engineState.nextStartTime);
        const duration = audioBuffer.duration;
        if (startAt - now > 1.0) {
          // Hard reset queue to avoid runaway latency
          engineState.nextStartTime = now + 0.05;
        }
        source.start(engineState.nextStartTime || startAt);
        engineState.nextStartTime = (engineState.nextStartTime || startAt) + duration;
      },
    };
  }, []);

  return {
    isStarted,
    isMuted,
    volume,
    ...api,
  };
}

import React, { useEffect, useRef, useState } from 'react';
import { Flame, Headphones, Pause, Play, Plus, RotateCcw, Timer, Volume2, VolumeX, CloudRain } from 'lucide-react';

export const StudioAmbientDock: React.FC = () => {
  // Pomodoro Focus Timer
  const [totalSeconds, setTotalSeconds] = useState(25 * 60);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [timerRunning, setTimerRunning] = useState(false);

  // Web Audio API Soundscape Synthesizer
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [rainLevel, setRainLevel] = useState(35);
  const [warmthLevel, setWarmthLevel] = useState(25);
  const [chordLevel, setChordLevel] = useState(20);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const rainGainRef = useRef<GainNode | null>(null);
  const warmthGainRef = useRef<GainNode | null>(null);
  const chordGainRef = useRef<GainNode | null>(null);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  // Cleanly stop Web Audio on unmount
  useEffect(() => {
    return () => {
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, []);

  // Update audio gains smoothly when sliders change
  useEffect(() => {
    if (!audioCtxRef.current || !audioEnabled) return;
    const now = audioCtxRef.current.currentTime;
    if (rainGainRef.current) {
      rainGainRef.current.gain.setTargetAtTime((rainLevel / 100) * 0.14, now, 0.08);
    }
    if (warmthGainRef.current) {
      warmthGainRef.current.gain.setTargetAtTime((warmthLevel / 100) * 0.12, now, 0.08);
    }
    if (chordGainRef.current) {
      chordGainRef.current.gain.setTargetAtTime((chordLevel / 100) * 0.05, now, 0.08);
    }
  }, [rainLevel, warmthLevel, chordLevel, audioEnabled]);

  const toggleSoundscape = async () => {
    if (audioEnabled) {
      if (audioCtxRef.current) {
        await audioCtxRef.current.suspend().catch(() => {});
      }
      setAudioEnabled(false);
      return;
    }

    try {
      if (!audioCtxRef.current) {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();

        // Generate 2 seconds of smooth pink-ish noise buffer
        const bufferSize = ctx.sampleRate * 2;
        const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const output = noiseBuffer.getChannelData(0);
        let b0 = 0;
        let b1 = 0;
        let b2 = 0;
        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99765 * b0 + white * 0.099046;
          b1 = 0.963 * b1 + white * 0.2965164;
          b2 = 0.57 * b2 + white * 1.0526913;
          output[i] = (b0 + b1 + b2 + white * 0.1848) * 0.12;
        }

        // Layer 1: Monsoon Rain (bandpass noise)
        const rainSrc = ctx.createBufferSource();
        rainSrc.buffer = noiseBuffer;
        rainSrc.loop = true;
        const rainFilter = ctx.createBiquadFilter();
        rainFilter.type = 'bandpass';
        rainFilter.frequency.value = 1100;
        rainFilter.Q.value = 0.7;
        const rainGain = ctx.createGain();
        rainGain.gain.value = (rainLevel / 100) * 0.14;
        rainSrc.connect(rainFilter);
        rainFilter.connect(rainGain);
        rainGain.connect(ctx.destination);
        rainSrc.start();
        rainGainRef.current = rainGain;

        // Layer 2: Library Fireplace / Room Warmth (lowpass noise)
        const warmthSrc = ctx.createBufferSource();
        warmthSrc.buffer = noiseBuffer;
        warmthSrc.loop = true;
        const warmthFilter = ctx.createBiquadFilter();
        warmthFilter.type = 'lowpass';
        warmthFilter.frequency.value = 260;
        const warmthGain = ctx.createGain();
        warmthGain.gain.value = (warmthLevel / 100) * 0.12;
        warmthSrc.connect(warmthFilter);
        warmthFilter.connect(warmthGain);
        warmthGain.connect(ctx.destination);
        warmthSrc.start();
        warmthGainRef.current = warmthGain;

        // Layer 3: Soft Study Harmonic Chord
        const chordGain = ctx.createGain();
        chordGain.gain.value = (chordLevel / 100) * 0.05;
        chordGain.connect(ctx.destination);
        [174.61, 220, 261.63].forEach((freq) => {
          const osc = ctx.createOscillator();
          osc.type = 'sine';
          osc.frequency.value = freq;
          osc.connect(chordGain);
          osc.start();
        });
        chordGainRef.current = chordGain;

        audioCtxRef.current = ctx;
      } else {
        await audioCtxRef.current.resume().catch(() => {});
      }
      setAudioEnabled(true);
    } catch {
      setAudioEnabled(false);
    }
  };

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');
  const timerProgress = totalSeconds > 0 ? ((totalSeconds - secondsLeft) / totalSeconds) * 100 : 0;

  return (
    <section
      aria-label="Study Focus Timer and Ambient Soundscape"
      className="bg-white border border-[#E2DDD3] rounded-2xl p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center"
    >
      {/* Pomodoro Focus Timer */}
      <div className="lg:col-span-5 flex flex-wrap items-center justify-between gap-4 lg:border-r lg:border-[#EFECE5] lg:pr-5">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#1F4E46]/10 border border-[#1F4E46]/20 flex items-center justify-center text-[#1F4E46] shrink-0">
            <Timer className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-wider font-semibold text-[#787268]">
              Study Focus Timer
            </p>
            <p className="font-mono text-2xl font-semibold text-[#1A1917] tabular-nums leading-tight">
              {mins}:{secs}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setTimerRunning((r) => !r)}
            aria-label={timerRunning ? 'Pause focus timer' : 'Start focus timer'}
            className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#1F4E46] text-white hover:bg-[#173B35] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            {timerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{timerRunning ? 'Pause' : 'Start Focus'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTotalSeconds((t) => t + 300);
              setSecondsLeft((s) => s + 300);
            }}
            aria-label="Add 5 minutes to focus timer"
            className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-[#E2DDD3] bg-[#F8F6F1] text-xs font-medium text-[#1A1917] hover:border-[#1A1917] inline-flex items-center gap-1 whitespace-nowrap"
          >
            <Plus className="w-3 h-3" />
            <span>5m</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTimerRunning(false);
              setTotalSeconds(25 * 60);
              setSecondsLeft(25 * 60);
            }}
            aria-label="Reset focus timer"
            className="min-h-[38px] min-w-[38px] rounded-lg border border-[#E2DDD3] bg-white text-[#4A463F] hover:text-[#1A1917] inline-flex items-center justify-center"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="w-full h-1.5 rounded-full bg-[#EFECE5] overflow-hidden">
          <div
            className="h-full bg-[#B48A3E] transition-all duration-300"
            style={{ width: `${Math.min(100, Math.round(timerProgress))}%` }}
          />
        </div>
      </div>

      {/* Interactive Ambient Audio Mixer */}
      <div className="lg:col-span-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={toggleSoundscape}
            aria-pressed={audioEnabled}
            className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap ${
              audioEnabled
                ? 'bg-[#1F4E46] text-white'
                : 'bg-[#F8F6F1] border border-[#E2DDD3] text-[#1A1917] hover:border-[#1F4E46]'
            }`}
          >
            {audioEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            <span>{audioEnabled ? 'Study Audio On' : 'Play Study Ambience'}</span>
          </button>
        </div>

        <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="flex flex-col gap-1 text-xs text-[#4A463F]">
            <span className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1 font-medium text-[#1A1917]">
                <CloudRain className="w-3.5 h-3.5 text-[#1F4E46]" /> Rain
              </span>
              <span className="font-mono text-[11px] tabular-nums">{rainLevel}%</span>
            </span>
            <input
              type="range"
              min={0}
              max={100}
              value={rainLevel}
              onChange={(e) => setRainLevel(Number(e.target.value))}
              aria-label="Monsoon Rain volume"
              className="accent-[#1F4E46] cursor-pointer"
            />
          </label>

          <label className="flex flex-col gap-1 text-xs text-[#4A463F]">
            <span className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1 font-medium text-[#1A1917]">
                <Flame className="w-3.5 h-3.5 text-[#B48A3E]" /> Hearth
              </span>
              <span className="font-mono text-[11px] tabular-nums">{warmthLevel}%</span>
            </span>
            <input
              type="range"
              min={0}
              max={100}
              value={warmthLevel}
              onChange={(e) => setWarmthLevel(Number(e.target.value))}
              aria-label="Hearth warmth volume"
              className="accent-[#B48A3E] cursor-pointer"
            />
          </label>

          <label className="flex flex-col gap-1 text-xs text-[#4A463F]">
            <span className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1 font-medium text-[#1A1917]">
                <Headphones className="w-3.5 h-3.5 text-[#1F4E46]" /> Focus Tone
              </span>
              <span className="font-mono text-[11px] tabular-nums">{chordLevel}%</span>
            </span>
            <input
              type="range"
              min={0}
              max={100}
              value={chordLevel}
              onChange={(e) => setChordLevel(Number(e.target.value))}
              aria-label="Focus chord volume"
              className="accent-[#1F4E46] cursor-pointer"
            />
          </label>
        </div>
      </div>
    </section>
  );
};

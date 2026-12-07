import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BellOff,
  CloudRain,
  Flame,
  Headphones,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Timer,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  AMBIENT_PRESETS,
  AMBIENT_TRACK_URLS,
  clampAudioLevel,
  computeAudioVolume,
  DEFAULT_AMBIENT_MIX,
  formatTimerClock,
  matchAmbientPreset,
  type AmbientMix,
  type AmbientTrackKey,
} from '../../utils/ambientMix';

const AMBIENT_STORAGE_KEY = 'dbs_studio_ambient_v1';

interface StoredAmbientState {
  mix: AmbientMix;
  chimeOnEnd: boolean;
}

function loadStoredAmbient(): StoredAmbientState {
  try {
    const raw = window.localStorage.getItem(AMBIENT_STORAGE_KEY);
    if (!raw) return { mix: DEFAULT_AMBIENT_MIX, chimeOnEnd: true };
    const parsed = JSON.parse(raw) as Partial<StoredAmbientState>;
    return {
      mix: {
        rain: clampAudioLevel(parsed.mix?.rain ?? DEFAULT_AMBIENT_MIX.rain),
        fire: clampAudioLevel(parsed.mix?.fire ?? DEFAULT_AMBIENT_MIX.fire),
        focus: clampAudioLevel(parsed.mix?.focus ?? DEFAULT_AMBIENT_MIX.focus),
      },
      chimeOnEnd: parsed.chimeOnEnd ?? true,
    };
  } catch {
    return { mix: DEFAULT_AMBIENT_MIX, chimeOnEnd: true };
  }
}

export const StudioAmbientDock: React.FC = () => {
  const initialStored = useMemo(loadStoredAmbient, []);

  // Pomodoro Focus Timer
  const [totalSeconds, setTotalSeconds] = useState(25 * 60);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [timerRunning, setTimerRunning] = useState(false);
  const [chimeOnEnd, setChimeOnEnd] = useState<boolean>(initialStored.chimeOnEnd);

  // Real Audio Mixer State
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [mix, setMix] = useState<AmbientMix>(initialStored.mix);
  const lastNonZeroRef = useRef<AmbientMix>({
    rain: initialStored.mix.rain || 50,
    fire: initialStored.mix.fire || 50,
    focus: initialStored.mix.focus || 40,
  });

  const tracksRef = useRef<Record<AmbientTrackKey, HTMLAudioElement | null>>({
    rain: null,
    fire: null,
    focus: null,
  });
  const chimeRef = useRef<HTMLAudioElement | null>(null);

  // Lazily create real HTMLAudioElement instances
  const ensureAudioElements = useCallback(() => {
    (['rain', 'fire', 'focus'] as AmbientTrackKey[]).forEach((key) => {
      if (!tracksRef.current[key]) {
        const el = new Audio(AMBIENT_TRACK_URLS[key]);
        el.loop = true;
        el.preload = 'auto';
        tracksRef.current[key] = el;
      }
    });
    if (!chimeRef.current) {
      const bell = new Audio(AMBIENT_TRACK_URLS.chime);
      bell.preload = 'auto';
      chimeRef.current = bell;
    }
  }, []);

  const playChime = useCallback(() => {
    try {
      ensureAudioElements();
      const bell = chimeRef.current;
      if (!bell) return;
      bell.currentTime = 0;
      bell.volume = 0.72;
      void bell.play().catch(() => {});
    } catch {
      // Ignore autoplay blocks
    }
  }, [ensureAudioElements]);

  // Persist audio mix & chime setting cleanly
  useEffect(() => {
    try {
      window.localStorage.setItem(
        AMBIENT_STORAGE_KEY,
        JSON.stringify({ mix, chimeOnEnd })
      );
    } catch {
      // Ignore storage quota issues
    }
  }, [mix, chimeOnEnd]);

  // Timer tick with completion chime
  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          if (chimeOnEnd) {
            playChime();
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, chimeOnEnd, playChime]);

  // Sync volumes smoothly whenever mix or audioEnabled changes
  useEffect(() => {
    (['rain', 'fire', 'focus'] as AmbientTrackKey[]).forEach((key) => {
      const el = tracksRef.current[key];
      if (!el) return;
      el.volume = computeAudioVolume(mix[key], !audioEnabled);
    });
  }, [mix, audioEnabled]);

  // Clean up audio on unmount
  useEffect(() => {
    return () => {
      (['rain', 'fire', 'focus'] as AmbientTrackKey[]).forEach((key) => {
        const el = tracksRef.current[key];
        if (el) {
          el.pause();
          el.src = '';
          tracksRef.current[key] = null;
        }
      });
      if (chimeRef.current) {
        chimeRef.current.pause();
        chimeRef.current.src = '';
        chimeRef.current = null;
      }
    };
  }, []);

  const startTracksPlayback = useCallback(
    async (targetMix: AmbientMix) => {
      ensureAudioElements();
      const entries = (['rain', 'fire', 'focus'] as AmbientTrackKey[]).map(async (key) => {
        const el = tracksRef.current[key];
        if (!el) return;
        el.volume = computeAudioVolume(targetMix[key], false);
        if (el.paused) {
          await el.play().catch(() => {});
        }
      });
      await Promise.all(entries);
      setAudioEnabled(true);
    },
    [ensureAudioElements]
  );

  const pauseAllTracks = useCallback(() => {
    (['rain', 'fire', 'focus'] as AmbientTrackKey[]).forEach((key) => {
      const el = tracksRef.current[key];
      if (el && !el.paused) {
        el.pause();
      }
    });
    setAudioEnabled(false);
  }, []);

  const toggleSoundscape = async () => {
    if (audioEnabled) {
      pauseAllTracks();
      return;
    }
    await startTracksPlayback(mix);
  };

  const applyPreset = async (presetMix: AmbientMix) => {
    const next = {
      rain: clampAudioLevel(presetMix.rain),
      fire: clampAudioLevel(presetMix.fire),
      focus: clampAudioLevel(presetMix.focus),
    };
    if (next.rain > 0) lastNonZeroRef.current.rain = next.rain;
    if (next.fire > 0) lastNonZeroRef.current.fire = next.fire;
    if (next.focus > 0) lastNonZeroRef.current.focus = next.focus;
    setMix(next);
    await startTracksPlayback(next);
  };

  const handleSliderChange = (key: AmbientTrackKey, val: number) => {
    const clamped = clampAudioLevel(val);
    if (clamped > 0) {
      lastNonZeroRef.current[key] = clamped;
    }
    const nextMix = { ...mix, [key]: clamped };
    setMix(nextMix);
    if (!audioEnabled && clamped > 0) {
      void startTracksPlayback(nextMix);
    }
  };

  const toggleChannelMute = (key: AmbientTrackKey) => {
    const currentlyZero = mix[key] === 0;
    const nextVal = currentlyZero ? lastNonZeroRef.current[key] || 50 : 0;
    const nextMix = { ...mix, [key]: nextVal };
    setMix(nextMix);
    if (currentlyZero && !audioEnabled) {
      void startTracksPlayback(nextMix);
    }
  };

  const setTimerPreset = (minutes: number) => {
    setTimerRunning(false);
    setTotalSeconds(minutes * 60);
    setSecondsLeft(minutes * 60);
  };

  const activePresetId = matchAmbientPreset(mix);
  const { mins, secs } = formatTimerClock(secondsLeft);
  const timerProgress = totalSeconds > 0 ? ((totalSeconds - secondsLeft) / totalSeconds) * 100 : 0;

  return (
    <section
      aria-label="Study Focus Timer and Real Ambient Soundscape"
      className="bg-white border border-[#E2DDD3] rounded-2xl p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center"
    >
      {/* Pomodoro Focus Timer */}
      <div className="lg:col-span-5 flex flex-col gap-3 lg:border-r lg:border-[#EFECE5] lg:pr-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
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
              className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#1F4E46] text-white hover:bg-[#173B35] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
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
              className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-[#E2DDD3] bg-[#F8F6F1] text-xs font-medium text-[#1A1917] hover:border-[#1A1917] inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3 h-3" />
              <span>5m</span>
            </button>
            <button
              type="button"
              onClick={() => setTimerPreset(25)}
              aria-label="Reset focus timer"
              className="min-h-[38px] min-w-[38px] rounded-lg border border-[#E2DDD3] bg-white text-[#4A463F] hover:text-[#1A1917] inline-flex items-center justify-center cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 text-[11px]">
          <div className="flex items-center gap-1">
            {[15, 25, 45].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setTimerPreset(m)}
                className={`px-2 py-1 rounded-md border font-mono tabular-nums transition-colors cursor-pointer ${
                  totalSeconds === m * 60
                    ? 'bg-[#1F4E46]/10 border-[#1F4E46]/30 text-[#1F4E46] font-semibold'
                    : 'bg-[#F8F6F1] border-[#E2DDD3] text-[#4A463F] hover:text-[#1A1917]'
                }`}
              >
                {m}m
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              const next = !chimeOnEnd;
              setChimeOnEnd(next);
              if (next) playChime();
            }}
            aria-pressed={chimeOnEnd}
            className={`px-2.5 py-1 rounded-md border inline-flex items-center gap-1 font-medium transition-colors whitespace-nowrap cursor-pointer ${
              chimeOnEnd
                ? 'bg-[#B48A3E]/12 border-[#B48A3E]/40 text-[#6F511A]'
                : 'bg-[#F8F6F1] border-[#E2DDD3] text-[#787268]'
            }`}
          >
            {chimeOnEnd ? <Bell className="w-3 h-3" /> : <BellOff className="w-3 h-3" />}
            <span>{chimeOnEnd ? 'End Bell On' : 'Bell Muted'}</span>
          </button>
        </div>

        <div className="w-full h-1.5 rounded-full bg-[#EFECE5] overflow-hidden">
          <div
            className="h-full bg-[#B48A3E] transition-all duration-300"
            style={{ width: `${Math.min(100, Math.round(timerProgress))}%` }}
          />
        </div>
      </div>

      {/* Real Multi-Track Study Soundscape Bar */}
      <div className="lg:col-span-7 flex flex-col gap-3.5">
        {/* Top Row: Master Play Toggle + Quick Study Sound Presets */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={toggleSoundscape}
            aria-pressed={audioEnabled}
            className={`min-h-[38px] px-4 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              audioEnabled
                ? 'bg-[#1F4E46] text-white shadow-sm'
                : 'bg-[#F8F6F1] border border-[#E2DDD3] text-[#1A1917] hover:border-[#1F4E46]'
            }`}
          >
            {audioEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            <span>{audioEnabled ? 'Playing Real Audio' : 'Play Study Audio'}</span>
          </button>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {AMBIENT_PRESETS.map((preset) => {
              const isActive = activePresetId === preset.id && audioEnabled;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPreset(preset.mix)}
                  className={`min-h-[32px] px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-[#1F4E46]/10 border-[#1F4E46] text-[#1F4E46] font-semibold'
                      : 'bg-[#F8F6F1] border-[#E2DDD3] text-[#4A463F] hover:border-[#1A1917] hover:text-[#1A1917]'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Bottom Row: Rain, Fire, and Focus Tone Independent Real Audio Channels */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          {/* Rain Channel */}
          <div className="flex flex-col gap-1.5 text-xs text-[#4A463F]">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => toggleChannelMute('rain')}
                aria-label={mix.rain === 0 ? 'Unmute Rain sound' : 'Mute Rain sound'}
                className="inline-flex items-center gap-1.5 font-medium text-[#1A1917] hover:text-[#1F4E46] cursor-pointer whitespace-nowrap"
              >
                <CloudRain
                  className={`w-3.5 h-3.5 ${mix.rain > 0 ? 'text-[#1F4E46]' : 'text-[#9A948A]'}`}
                />
                <span className={mix.rain === 0 ? 'line-through text-[#787268]' : ''}>Rain</span>
              </button>
              <span className="font-mono text-[11px] tabular-nums">{mix.rain}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={mix.rain}
              onChange={(e) => handleSliderChange('rain', Number(e.target.value))}
              aria-label="Real Rain volume"
              className="accent-[#1F4E46] cursor-pointer"
            />
          </div>

          {/* Fire Channel */}
          <div className="flex flex-col gap-1.5 text-xs text-[#4A463F]">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => toggleChannelMute('fire')}
                aria-label={mix.fire === 0 ? 'Unmute Fire sound' : 'Mute Fire sound'}
                className="inline-flex items-center gap-1.5 font-medium text-[#1A1917] hover:text-[#B48A3E] cursor-pointer whitespace-nowrap"
              >
                <Flame
                  className={`w-3.5 h-3.5 ${mix.fire > 0 ? 'text-[#B48A3E]' : 'text-[#9A948A]'}`}
                />
                <span className={mix.fire === 0 ? 'line-through text-[#787268]' : ''}>Fire</span>
              </button>
              <span className="font-mono text-[11px] tabular-nums">{mix.fire}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={mix.fire}
              onChange={(e) => handleSliderChange('fire', Number(e.target.value))}
              aria-label="Crackling Fire volume"
              className="accent-[#B48A3E] cursor-pointer"
            />
          </div>

          {/* Focus Tone Channel */}
          <div className="flex flex-col gap-1.5 text-xs text-[#4A463F]">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => toggleChannelMute('focus')}
                aria-label={mix.focus === 0 ? 'Unmute Focus Tone' : 'Mute Focus Tone'}
                className="inline-flex items-center gap-1.5 font-medium text-[#1A1917] hover:text-[#1F4E46] cursor-pointer whitespace-nowrap"
              >
                <Headphones
                  className={`w-3.5 h-3.5 ${mix.focus > 0 ? 'text-[#1F4E46]' : 'text-[#9A948A]'}`}
                />
                <span className={mix.focus === 0 ? 'line-through text-[#787268]' : ''}>
                  Focus Tone
                </span>
              </button>
              <span className="font-mono text-[11px] tabular-nums">{mix.focus}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={mix.focus}
              onChange={(e) => handleSliderChange('focus', Number(e.target.value))}
              aria-label="Focus Tone volume"
              className="accent-[#1F4E46] cursor-pointer"
            />
          </div>
        </div>
      </div>
    </section>
  );
};

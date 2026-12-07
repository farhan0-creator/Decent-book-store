export type AmbientTrackKey = 'rain' | 'fire' | 'focus';

export interface AmbientMix {
  rain: number;
  fire: number;
  focus: number;
}

export interface AmbientPreset {
  id: string;
  label: string;
  mix: AmbientMix;
}

export const AMBIENT_TRACK_URLS: Record<AmbientTrackKey | 'chime', string> = {
  rain: '/audio/rain.mp3',
  fire: '/audio/fire.mp3',
  focus: '/audio/focus.mp3',
  chime: '/audio/chime.mp3',
};

export const AMBIENT_PRESETS: AmbientPreset[] = [
  {
    id: 'rainy-study',
    label: 'Rainy Study',
    mix: { rain: 65, fire: 20, focus: 15 },
  },
  {
    id: 'fireside',
    label: 'Crackling Fire',
    mix: { rain: 10, fire: 75, focus: 15 },
  },
  {
    id: 'deep-focus',
    label: 'Deep Focus',
    mix: { rain: 20, fire: 10, focus: 60 },
  },
  {
    id: 'storm-hearth',
    label: 'Storm & Fire',
    mix: { rain: 60, fire: 55, focus: 0 },
  },
];

export const DEFAULT_AMBIENT_MIX: AmbientMix = {
  rain: 45,
  fire: 30,
  focus: 25,
};

export function clampAudioLevel(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, Math.round(value)));
}

export function computeAudioVolume(level: number, muted = false): number {
  if (muted) return 0;
  const clamped = clampAudioLevel(level);
  if (clamped === 0) return 0;
  // Gentle perceptual volume curve so lower slider values stay subtle and natural
  return Number(Math.min(1, Math.pow(clamped / 100, 1.35)).toFixed(3));
}

export function matchAmbientPreset(mix: AmbientMix): string | null {
  const found = AMBIENT_PRESETS.find(
    (p) => p.mix.rain === mix.rain && p.mix.fire === mix.fire && p.mix.focus === mix.focus
  );
  return found ? found.id : null;
}

export function formatTimerClock(secondsLeft: number): { mins: string; secs: string } {
  const safe = Math.max(0, Math.floor(secondsLeft));
  return {
    mins: String(Math.floor(safe / 60)).padStart(2, '0'),
    secs: String(safe % 60).padStart(2, '0'),
  };
}

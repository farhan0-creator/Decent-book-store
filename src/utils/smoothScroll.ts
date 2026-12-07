export interface SmoothScrollConfig {
  speedMultiplier: number;
  damping: number;
  stopThreshold: number;
}

export const DEFAULT_SMOOTH_SCROLL_CONFIG: SmoothScrollConfig = {
  speedMultiplier: 0.62,
  damping: 0.085,
  stopThreshold: 0.35,
};

export function normalizeWheelDelta(
  deltaY: number,
  deltaMode: number,
  viewportHeight: number
): number {
  if (deltaMode === 1) {
    return deltaY * 32;
  }
  if (deltaMode === 2) {
    return deltaY * Math.max(viewportHeight, 300);
  }
  return deltaY;
}

export function computeNextScrollTarget(
  currentTarget: number,
  rawDeltaY: number,
  deltaMode: number,
  viewportHeight: number,
  maxScroll: number,
  speedMultiplier = DEFAULT_SMOOTH_SCROLL_CONFIG.speedMultiplier
): number {
  const normalized = normalizeWheelDelta(rawDeltaY, deltaMode, viewportHeight);
  const scaled = normalized * speedMultiplier;
  return Math.min(Math.max(0, maxScroll), Math.max(0, currentTarget + scaled));
}

export function stepSmoothScroll(
  currentY: number,
  targetY: number,
  damping = DEFAULT_SMOOTH_SCROLL_CONFIG.damping,
  stopThreshold = DEFAULT_SMOOTH_SCROLL_CONFIG.stopThreshold
): { nextY: number; done: boolean } {
  const diff = targetY - currentY;
  if (Math.abs(diff) <= stopThreshold) {
    return { nextY: targetY, done: true };
  }
  return {
    nextY: currentY + diff * damping,
    done: false,
  };
}

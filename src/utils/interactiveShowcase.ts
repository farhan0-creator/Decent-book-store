import type { Book } from '../types';

export interface OrbitAngles {
  yaw: number;
  pitch: number;
}

export interface BlindDateClues {
  parcelTag: string;
  vibeLine: string;
  clues: [string, string, string];
  priceInr: number;
}

export interface BuyingSummary {
  quantity: number;
  unitPriceInr: number;
  subtotalInr: number;
  freeDeliveryThresholdInr: number;
  qualifiesFreeDelivery: boolean;
  amountToFreeDeliveryInr: number;
  dispatchLabel: string;
}

export function normalizeYaw(yaw: number): number {
  let y = yaw % 360;
  if (y > 180) y -= 360;
  if (y < -180) y += 360;
  return Math.round(y);
}

export function clampPitch(pitch: number): number {
  return Math.round(Math.max(-28, Math.min(28, pitch)));
}

export function computeDragOrbitAngles(
  current: OrbitAngles,
  deltaX: number,
  deltaY: number,
  sensitivity = 0.55
): OrbitAngles {
  return {
    yaw: normalizeYaw(current.yaw + deltaX * sensitivity),
    pitch: clampPitch(current.pitch - deltaY * sensitivity * 0.65),
  };
}

export function buildBlindDateClues(book: Book): BlindDateClues {
  const priceInr = book.priceInr || 399;
  const topics = book.topics.filter(Boolean);
  const themes = book.themes.filter(Boolean);

  const clue1 = topics[0]
    ? `Explores ${topics.slice(0, 2).join(' & ')}`
    : `Curated from ${book.categoryName}`;
  const clue2 = themes[0]
    ? `Tone & theme: ${themes[0]}`
    : `Reader track: ${book.categoryName}`;
  const clue3 = book.publisher
    ? `Print heritage: ${book.publisher}`
    : `Authored with care in ${book.categoryName}`;

  const slugHash = book.slug
    .split('')
    .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const parcelCode = String((slugHash % 89) + 10);

  return {
    parcelTag: `Wrapped Parcel No. ${parcelCode}`,
    vibeLine: `Hand-picked ${book.categoryName} edition sealed in archival kraft paper.`,
    clues: [clue1, clue2, clue3],
    priceInr,
  };
}

export function computeBuyingSummary(
  unitPriceInr: number,
  quantity: number,
  freeDeliveryThresholdInr = 499
): BuyingSummary {
  const safeQty = Math.max(1, Math.min(10, Math.floor(quantity || 1)));
  const safePrice = Math.max(1, Math.round(unitPriceInr || 399));
  const subtotalInr = safePrice * safeQty;
  const qualifiesFreeDelivery = subtotalInr >= freeDeliveryThresholdInr;
  const amountToFreeDeliveryInr = qualifiesFreeDelivery
    ? 0
    : freeDeliveryThresholdInr - subtotalInr;

  return {
    quantity: safeQty,
    unitPriceInr: safePrice,
    subtotalInr,
    freeDeliveryThresholdInr,
    qualifiesFreeDelivery,
    amountToFreeDeliveryInr,
    dispatchLabel: qualifiesFreeDelivery
      ? 'Free Express COD · Dispatches within 24h from Hyderabad'
      : `Add ₹${amountToFreeDeliveryInr} more for Free Express COD`,
  };
}

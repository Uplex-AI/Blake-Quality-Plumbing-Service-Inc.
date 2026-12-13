export interface ReviewCardVisual {
  x: number;
  y: number;
  scale: number;
  opacity: number;
  zIndex: number;
  isFront: boolean;
}

export function wrapSignedOffset(rawOffset: number, totalSpan: number): number {
  if (totalSpan <= 0) return 0;
  const half = totalSpan / 2;
  let mod = ((rawOffset + half) % totalSpan + totalSpan) % totalSpan;
  return mod - half;
}

export function computeReviewCardVisual(relX: number, pitch: number): ReviewCardVisual {
  const safePitch = Math.max(1, pitch);
  const dist = Math.abs(relX) / safePitch;

  const focusRange = 1.25;
  const focus = dist >= focusRange ? 0 : 0.5 * (1 + Math.cos((dist / focusRange) * Math.PI));

  const scale = Number((0.9 + 0.14 * focus).toFixed(4));
  const y = Number((8 - 16 * focus).toFixed(2));

  let opacity: number;
  if (dist <= 1.25) {
    opacity = 0.78 + 0.22 * focus;
  } else if (dist <= 2.35) {
    const fadeProgress = (dist - 1.25) / 1.1;
    opacity = 0.78 * (1 - fadeProgress);
  } else {
    opacity = 0;
  }

  return {
    x: Number(relX.toFixed(2)),
    y,
    scale,
    opacity: Number(Math.max(0, Math.min(1, opacity)).toFixed(3)),
    zIndex: Math.max(1, Math.round(30 - dist * 10)),
    isFront: dist < 0.42,
  };
}

export function getFrontReviewIndex(offsetPx: number, pitch: number, count: number): number {
  if (count <= 0 || pitch <= 0) return 0;
  const rawIdx = Math.round(offsetPx / pitch);
  return ((rawIdx % count) + count) % count;
}

import type { TapInput } from '../core/types';

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Screen point to a lane tap: left half = lane 0, right half = lane 1, x/y normalised inside the lane. */
export function toLaneTap(clientX: number, clientY: number, box: Box): TapInput {
  const u = Math.min(1, Math.max(0, (clientX - box.left) / box.width));
  const y = Math.min(1, Math.max(0, (clientY - box.top) / box.height));
  const lane = u < 0.5 ? 0 : 1;
  return { lane, x: lane === 0 ? u * 2 : (u - 0.5) * 2, y };
}

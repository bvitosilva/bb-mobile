import type { MiniGameDef } from '../types';
import { balloon } from './balloon';
import { clock } from './clock';
import { ladder } from './ladder';
import { mash } from './mash';
import { odd } from './odd';

/** Mini-games offered in Free Play. */
export const GAMES: readonly MiniGameDef[] = [balloon, ladder, clock, odd];

export function getGame(id: string): MiniGameDef {
  const g = [...GAMES, mash].find((d) => d.id === id);
  if (!g) throw new Error(`Unknown mini-game: ${id}`);
  return g;
}

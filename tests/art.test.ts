import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GAMES } from '../src/core/games';
import { mash } from '../src/core/games/mash';
import { ART } from '../src/ui/art';

describe('art manifest', () => {
  for (const def of [...GAMES, mash]) {
    it(`${def.id} has an intro card and a backdrop that exist in public/`, () => {
      const a = ART[def.id];
      expect(a, `no art entry for ${def.id}`).toBeDefined();
      for (const path of [a!.intro, a!.backdrop]) {
        expect(path.startsWith('./art/')).toBe(true);
        expect(existsSync(`public/${path.slice(2)}`), path).toBe(true);
      }
    });
  }
  it('screens used by index.html exist', () => {
    for (const f of ['title.png', 'mode-select.png']) expect(existsSync(`public/art/${f}`), f).toBe(true);
  });
});

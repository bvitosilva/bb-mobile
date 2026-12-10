import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GAMES } from '../src/core/games';
import { mash } from '../src/core/games/mash';
import { ART, SCREEN_ART, UI_ART } from '../src/ui/art';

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

  const exists = (path: string) => existsSync(`public/${path.slice(2)}`);

  it('every screen backdrop exists', () => {
    for (const [name, path] of Object.entries(SCREEN_ART)) expect(exists(path), name).toBe(true);
  });

  it('every UI object exists as a transparent PNG', () => {
    const paths = [
      UI_ART.btnSolo,
      UI_ART.btnFriend,
      UI_ART.iconSolo,
      UI_ART.iconDuo,
      ...Object.values(UI_ART.badge),
      ...Object.values(UI_ART.plate),
      ...Object.values(UI_ART.tile),
      UI_ART.timer,
      UI_ART.panel,
      UI_ART.codeTile,
      UI_ART.emptySlot,
      UI_ART.lock,
      UI_ART.ribbon,
      UI_ART.flags,
    ];
    for (const path of paths) {
      expect(exists(path), path).toBe(true);
      const png = readFileSync(`public/${path.slice(2)}`);
      expect(png.readUInt8(25), `${path} must be RGBA (colour type 6)`).toBe(6);
    }
  });

  it('every pickable game has a menu tile', () => {
    for (const def of GAMES) expect(UI_ART.tile[def.id as keyof typeof UI_ART.tile], def.id).toBeDefined();
  });
});

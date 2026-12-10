/** vito's art by mini-game id. Paths are relative to the built page (files live in public/art). */
export interface GameArt {
  /** Flash-card shown during the 3 second intro. Title and verb are drawn into it (Indonesian only). */
  intro: string;
  /** Full-screen split backdrop: pink left lane (P1), blue right lane (P2), dashed divider. */
  backdrop: string;
}

export const ART: Record<string, GameArt> = {
  balloon: { intro: './art/balloon-intro.png', backdrop: './art/balloon-bg.png' },
  ladder: { intro: './art/ladder-intro.png', backdrop: './art/ladder-bg.png' },
  clock: { intro: './art/clock-intro.png', backdrop: './art/clock-bg.png' },
  odd: { intro: './art/odd-intro.png', backdrop: './art/odd-bg.png' },
  mash: { intro: './art/mash-intro.png', backdrop: './art/mash-bg.png' },
};

/** Full-screen backdrops for the menu screens and the score reveal. */
export const SCREEN_ART = {
  home: './art/home-bg.png',
  picker: './art/game-picker-bg.png',
  reveal: './art/score-reveal-bg.png',
} as const;

/** Transparent cut-outs (made with tools/cutout.py) drawn on top of the backdrops. */
export const UI_ART = {
  btnSolo: './art/ui/btn-main-sendiri.png',
  btnFriend: './art/ui/btn-lawan-teman.png',
  iconSolo: './art/ui/icon-solo.png',
  iconDuo: './art/ui/icon-duo.png',
  badge: {
    easy: './art/ui/badge-easy.png',
    normal: './art/ui/badge-normal.png',
    hard: './art/ui/badge-hard.png',
    selected: './art/ui/badge-selected.png',
  },
  plate: { left: './art/ui/nameplate-left.png', right: './art/ui/nameplate-right.png' },
  tile: {
    balloon: './art/ui/tile-balloon.png',
    ladder: './art/ui/tile-ladder.png',
    clock: './art/ui/tile-clock.png',
    odd: './art/ui/tile-odd.png',
    mash: './art/ui/tile-adutap.png',
  },
  // Not on screen yet; ready for the lobby, HUD and result panels.
  timer: './art/ui/timer-badge.png',
  panel: './art/ui/panel-plate.png',
  codeTile: './art/ui/code-tile.png',
  emptySlot: './art/ui/empty-slot.png',
  lock: './art/ui/lock.png',
  ribbon: './art/ui/ribbon.png',
  flags: './art/ui/flags.png',
} as const;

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

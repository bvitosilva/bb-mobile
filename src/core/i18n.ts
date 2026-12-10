export type Lang = 'id' | 'en';

const id = {
    "menu.title": "Mainan Gabut",
    "mode.free": "Main Bebas",
    "mode.adventure": "Petualangan",
    "mode.soon": "Segera hadir!",
    "menu.play": "Main",
    "menu.difficulty": "Kesulitan",
    "menu.language": "Bahasa",
    "menu.pick": "Pilih permainan",
    "difficulty.easy": "Mudah",
    "difficulty.normal": "Biasa",
    "difficulty.hard": "Sulit",
    "intro.vs": "Kamu lawan CPU",
    "hud.time": "Waktu",
    "cpu.name": "Ilham",
    "home.solo": "Main Sendiri",
    "home.friend": "Lawan Teman",
    "reveal.you": "Kamu",
    "result.win": "Kamu menang!",
    "result.lose": "Kamu kalah!",
    "result.draw": "Seri!",
    "result.score": "Skor: {n}",
    "result.tiebreak": "Menang lewat adu tap",
    "result.again": "Main lagi",
    "result.menu": "Menu",
    "tiebreak.banner": "SERI! Tap sekencang-kencangnya!",
    "rotate.hint": "Putar HP ke mode lanskap",
    "game.balloon.title": "Letuskan Balon",
    "game.balloon.verb": "TAP CEPAT!",
    "game.balloon.hint": "Tap terus untuk meniup balon",
    "game.ladder.title": "Panjat Tangga",
    "game.ladder.verb": "KIRI-KANAN!",
    "game.ladder.hint": "Tap kiri lalu kanan bergantian",
    "game.clock.title": "Hentikan Jarum",
    "game.clock.verb": "TAP PAS!",
    "game.clock.hint": "Tap saat jarum tepat di atas",
    "game.odd.title": "Mana yang Beda?",
    "game.odd.verb": "CARI!",
    "game.odd.hint": "Tap kotak yang warnanya beda",
    "game.mash.title": "Adu Tap",
    "game.mash.verb": "TAP TAP TAP!",
    "game.mash.hint": "Tap secepat mungkin",
  } as const;

export type TextKey = keyof typeof id;

export const DICT: Record<Lang, Record<TextKey, string>> = {
  id,
  en: {
    "menu.title": "Mainan Gabut",
    "mode.free": "Free Play",
    "mode.adventure": "Adventure",
    "mode.soon": "Coming soon!",
    "menu.play": "Play",
    "menu.difficulty": "Difficulty",
    "menu.language": "Language",
    "menu.pick": "Pick a game",
    "difficulty.easy": "Easy",
    "difficulty.normal": "Normal",
    "difficulty.hard": "Hard",
    "intro.vs": "You vs CPU",
    "hud.time": "Time",
    "cpu.name": "Ilham",
    "home.solo": "Play Solo",
    "home.friend": "Vs Friend",
    "reveal.you": "You",
    "result.win": "You win!",
    "result.lose": "You lose!",
    "result.draw": "Draw!",
    "result.score": "Score: {n}",
    "result.tiebreak": "Won the tap-off",
    "result.again": "Play again",
    "result.menu": "Menu",
    "tiebreak.banner": "TIE! Mash as fast as you can!",
    "rotate.hint": "Rotate your phone to landscape",
    "game.balloon.title": "Pop the Balloon",
    "game.balloon.verb": "TAP FAST!",
    "game.balloon.hint": "Keep tapping to inflate the balloon",
    "game.ladder.title": "Ladder Climb",
    "game.ladder.verb": "LEFT-RIGHT!",
    "game.ladder.hint": "Tap left, then right, alternating",
    "game.clock.title": "Stop the Hand",
    "game.clock.verb": "TAP ON TIME!",
    "game.clock.hint": "Tap when the hand points straight up",
    "game.odd.title": "Who's Different?",
    "game.odd.verb": "FIND IT!",
    "game.odd.hint": "Tap the square with a different colour",
    "game.mash.title": "Tap-off",
    "game.mash.verb": "MASH!",
    "game.mash.hint": "Tap as fast as you can",
  },
};

export interface I18n {
  lang: Lang;
  setLang(lang: Lang): void;
  t(key: TextKey, params?: Record<string, string | number>): string;
}

/** Indonesian by default, English toggle. */
export function createI18n(initial: Lang = 'id'): I18n {
  return {
    lang: initial,
    setLang(lang) {
      this.lang = lang;
    },
    t(key, params) {
      let s = DICT[this.lang][key];
      for (const [k, v] of Object.entries(params ?? {})) s = s.replaceAll(`{${k}}`, String(v));
      return s;
    },
  };
}

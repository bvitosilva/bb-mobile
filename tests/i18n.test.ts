import { describe, expect, it } from 'vitest';
import { GAMES } from '../src/core/games';
import { DICT, createI18n } from '../src/core/i18n';

describe('i18n', () => {
  it('defaults to Indonesian', () => {
    expect(createI18n().lang).toBe('id');
  });
  it('toggles to English and back', () => {
    const i = createI18n();
    const idText = i.t('menu.play');
    i.setLang('en');
    expect(i.t('menu.play')).not.toBe(idText);
    i.setLang('id');
    expect(i.t('menu.play')).toBe(idText);
  });
  it('id and en have identical keys and no empty strings', () => {
    expect(Object.keys(DICT.en).sort()).toEqual(Object.keys(DICT.id).sort());
    for (const lang of ['id', 'en'] as const)
      for (const [k, v] of Object.entries(DICT[lang])) expect(v, `${lang}:${k}`).not.toBe('');
  });
  it('has text for every mini-game', () => {
    for (const g of GAMES)
      for (const k of [g.titleKey, g.verbKey, g.hintKey]) expect(DICT.id[k], k).toBeTruthy();
  });
  it('fills {n} style params', () => {
    const i = createI18n();
    expect(i.t('result.score', { n: 5 })).toContain('5');
  });
  it('has mode select text in both languages', () => {
    const i = createI18n();
    for (const lang of ['id', 'en'] as const) {
      i.setLang(lang);
      for (const k of ['mode.free', 'mode.adventure', 'mode.soon'] as const) expect(i.t(k), `${lang}:${k}`).not.toBe('');
    }
    i.setLang('id');
    expect(i.t('mode.free')).toBe('Main Bebas');
  });
  it('has the opponent name Ilham in one place, and the home flow texts', () => {
    const i = createI18n();
    expect(i.t('cpu.name')).toBe('Ilham');
    for (const lang of ['id', 'en'] as const) {
      i.setLang(lang);
      for (const k of ['home.solo', 'home.friend', 'reveal.you'] as const) expect(i.t(k), `${lang}:${k}`).not.toBe('');
    }
    i.setLang('id');
    expect(i.t('home.solo')).toBe('Main Sendiri');
    expect(i.t('home.friend')).toBe('Lawan Teman');
  });
});

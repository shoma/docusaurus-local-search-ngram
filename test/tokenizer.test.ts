import { describe, expect, it } from 'vitest';
import { countNgrams, generateNgrams, normalizeText, splitQueryTerms } from '../src/core/tokenizer';

describe('tokenizer', () => {
  it('normalizes full-width ASCII, half-width Katakana, case, and spaces via NFKC', () => {
    expect(normalizeText('Ｄｏｃｕｓａｕｒｕｓ　ｶﾀｶﾅ  検索')).toBe('docusaurus カタカナ 検索');
  });

  it('generates character bigrams for Japanese text', () => {
    expect(generateNgrams('日本語検索', 2)).toEqual(['日本', '本語', '語検', '検索']);
  });

  it('supports configurable ngramSize (trigram and unigram)', () => {
    expect(generateNgrams('日本語検索', 3)).toEqual(['日本語', '本語検', '語検索']);
    expect(generateNgrams('日本語', 1)).toEqual(['日', '本', '語']);
  });

  it('splits on punctuation and whitespace without bridging unrelated tokens', () => {
    expect(generateNgrams('Docusaurus、日本語。', 2)).toEqual([
      'do',
      'oc',
      'cu',
      'us',
      'sa',
      'au',
      'ur',
      'ru',
      'us',
      '日本',
      '本語',
    ]);
  });

  it('preserves segments shorter than ngramSize', () => {
    expect(generateNgrams('猫 と 犬', 2)).toEqual(['猫', 'と', '犬']);
  });

  it('splits query terms cleanly', () => {
    expect(splitQueryTerms('  Docusaurus　日本語  設定 ')).toEqual([
      'docusaurus',
      '日本語',
      '設定',
    ]);
  });

  it('counts n-gram frequencies accurately', () => {
    const counts = countNgrams(['日本', '本語', '日本']);
    expect(counts.get('日本')).toBe(2);
    expect(counts.get('本語')).toBe(1);
  });
});

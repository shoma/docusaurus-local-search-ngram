import { describe, expect, it } from 'vitest';
import { buildIndex } from '../src/core/indexer';
import { buildSnippet, search } from '../src/core/searcher';
import type { SectionDocument } from '../src/types';

const SAMPLE_SECTIONS: SectionDocument[] = [
  {
    pageTitle: 'はじめに',
    sectionTitle: 'インストール方法',
    url: '/docs/intro#install',
    pageUrl: '/docs/intro',
    content: 'npm install @shoma/docusaurus-local-search-ngram を実行してプラグインをインストールします。',
  },
  {
    pageTitle: 'はじめに',
    sectionTitle: '基本設定',
    url: '/docs/intro#config',
    pageUrl: '/docs/intro',
    content: 'docusaurus.config.ts にプラグインを追加し、ngramSize や indexDocs を設定できます。',
  },
  {
    pageTitle: 'はじめに',
    sectionTitle: '高度な設定',
    url: '/docs/intro#advanced',
    pageUrl: '/docs/intro',
    content: 'fieldWeights を変更して設定の優先度や検索スコアを調整できます。',
  },
  {
    pageTitle: '日本語検索の仕組み',
    sectionTitle: 'N-gram インデックス',
    url: '/docs/japanese-search#ngram',
    pageUrl: '/docs/japanese-search',
    content: '形態素解析を使わずに文字単位のN-gramで日本語ドキュメントを高速に検索します。猫や犬などの短い単語も検索可能です。',
  },
  {
    pageTitle: 'English Guide',
    sectionTitle: 'BM25 Ranking',
    url: '/docs/english-guide#bm25',
    pageUrl: '/docs/english-guide',
    content: 'BM25 ranks matching sections based on term frequency and inverse document frequency.',
  },
];

describe('indexer and BM25 searcher', () => {
  const index = buildIndex(SAMPLE_SECTIONS, { ngramSize: 2 });

  it('finds Japanese documents accurately', () => {
    const results = search(index, '形態素解析');
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].doc.url).toBe('/docs/japanese-search#ngram');
  });

  it('normalizes half-width Katakana and full-width ASCII queries', () => {
    const results = search(index, 'ｲﾝｽﾄｰﾙ');
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].doc.url).toBe('/docs/intro#install');

    const asciiResults = search(index, 'ＢＭ２５');
    expect(asciiResults.length).toBeGreaterThan(0);
    expect(asciiResults[0].doc.url).toBe('/docs/english-guide#bm25');
  });

  it('supports single-character Japanese Kanji queries when ngramSize is 2', () => {
    const results = search(index, '猫');
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].doc.url).toBe('/docs/japanese-search#ngram');
  });

  it('uses OR semantics for multi-term queries and ranks documents matching more terms higher', () => {
    const results = search(index, '形態素解析 インストール');
    expect(results.length).toBeGreaterThanOrEqual(2);
    const urls = results.map((r) => r.doc.url);
    expect(urls).toContain('/docs/japanese-search#ngram');
    expect(urls).toContain('/docs/intro#install');
  });

  it('ranks pageTitle and sectionTitle matches higher than body-only matches', () => {
    const results = search(index, '基本設定');
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].doc.url).toBe('/docs/intro#config');
  });

  it('enforces maxResultsPerPage to prevent one page from dominating results', () => {
    const results = search(index, '設定', { maxResultsPerPage: 1 });
    const introResults = results.filter((r) => r.doc.pageUrl === '/docs/intro');
    expect(introResults.length).toBe(1);
  });

  it('builds a focused snippet centered around the matched term', () => {
    const longText = `${'あ'.repeat(120)}ターゲット文字列${'い'.repeat(120)}`;
    const snippet = buildSnippet(longText, ['ターゲット'], 60);
    expect(snippet).toContain('ターゲット');
    expect(snippet.startsWith('…')).toBe(true);
    expect(snippet.endsWith('…')).toBe(true);
  });

  it('returns empty array for empty or whitespace queries', () => {
    expect(search(index, '   ')).toEqual([]);
  });
});

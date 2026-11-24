import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, describe, expect, it } from 'vitest';
import type { LoadContext } from '@docusaurus/types';
import docusaurusSearchNgram, { search, validateOptions } from '../src/index';
import type { SearchIndex } from '../src/types';

const tempDirs: string[] = [];

function createTempBuildDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'docusaurus-local-search-ngram-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir && fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe('validateOptions', () => {
  it('returns normalized defaults including plugin id when no options are passed', () => {
    const opts = validateOptions({});
    expect(opts.id).toBe('default');
    expect(opts.ngramSize).toBe(2);
    expect(opts.indexDocs).toBe(true);
    expect(opts.indexBlog).toBe(true);
    expect(opts.indexPages).toBe(false);
    expect(opts.indexFilename).toBe('search-index.json');
  });

  it('preserves custom plugin id when provided', () => {
    const opts = validateOptions({ options: { id: 'custom-search' } });
    expect(opts.id).toBe('custom-search');
  });

  it('throws on invalid ngramSize', () => {
    expect(() => validateOptions({ options: { ngramSize: 0 } })).toThrow(/ngramSize/);
    expect(() => validateOptions({ options: { ngramSize: 10 } })).toThrow(/ngramSize/);
  });
});

describe('plugin postBuild integration', () => {
  it('generates a searchable N-gram index from built HTML files', async () => {
    const outDir = createTempBuildDir();

    // Create mock Docusaurus build output
    fs.mkdirSync(path.join(outDir, 'docs', 'guide'), { recursive: true });
    fs.mkdirSync(path.join(outDir, 'blog', 'release'), { recursive: true });

    fs.writeFileSync(
      path.join(outDir, 'docs', 'guide', 'index.html'),
      `<html><body><article>
        <h1>日本語ガイド</h1>
        <p>Docusaurus でローカル検索を実現します。</p>
        <h2 id="setup">セットアップ</h2>
        <p>設定ファイルにプラグインを追加してください。</p>
      </article></body></html>`,
      'utf-8',
    );

    fs.writeFileSync(
      path.join(outDir, 'blog', 'release', 'index.html'),
      `<html><body><article>
        <h1>Release Notes</h1>
        <p>Added BM25 scoring and Japanese N-gram support.</p>
      </article></body></html>`,
      'utf-8',
    );

    fs.writeFileSync(
      path.join(outDir, '404.html'),
      `<html><body><main><h1>Page Not Found</h1></main></body></html>`,
      'utf-8',
    );

    const plugin = docusaurusSearchNgram({} as LoadContext, {
      ngramSize: 2,
      indexFilename: 'search-index.json',
    });

    await plugin.postBuild?.({
      outDir,
      routesPaths: ['/docs/guide', '/blog/release', '/404.html'],
      baseUrl: '/',
    } as Parameters<NonNullable<typeof plugin.postBuild>>[0]);

    const indexPath = path.join(outDir, 'search-index.json');
    expect(fs.existsSync(indexPath)).toBe(true);

    const searchIndex = JSON.parse(fs.readFileSync(indexPath, 'utf-8')) as SearchIndex;
    expect(searchIndex.version).toBe(1);
    expect(searchIndex.ngramSize).toBe(2);
    expect(searchIndex.docs.some((d) => d.url === '/404.html')).toBe(false);

    const jaResults = search(searchIndex, 'セットアップ');
    expect(jaResults.length).toBeGreaterThan(0);
    expect(jaResults[0].doc.url).toBe('/docs/guide#setup');

    const enResults = search(searchIndex, 'BM25');
    expect(enResults.length).toBeGreaterThan(0);
    expect(enResults[0].doc.url).toBe('/blog/release');
  });
});

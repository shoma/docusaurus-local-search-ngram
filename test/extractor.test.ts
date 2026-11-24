import { describe, expect, it } from 'vitest';
import { extractSectionsFromHtml, shouldIndexRoute } from '../src/extractor';
import { DEFAULT_OPTIONS } from '../src/options';

describe('shouldIndexRoute', () => {
  it('indexes docs and blog by default, excludes pages and 404', () => {
    expect(shouldIndexRoute('/docs/intro', '/', DEFAULT_OPTIONS)).toBe(true);
    expect(shouldIndexRoute('/blog/hello', '/', DEFAULT_OPTIONS)).toBe(true);
    expect(shouldIndexRoute('/about', '/', DEFAULT_OPTIONS)).toBe(false);
    expect(shouldIndexRoute('/404.html', '/', DEFAULT_OPTIONS)).toBe(false);
    expect(shouldIndexRoute('/search', '/', DEFAULT_OPTIONS)).toBe(false);
  });

  it('supports indexPages and ignoreRoutes (string & RegExp)', () => {
    const opts = {
      ...DEFAULT_OPTIONS,
      indexPages: true,
      ignoreRoutes: ['/docs/private', /^\/blog\/tags\//],
    };
    expect(shouldIndexRoute('/about', '/', opts)).toBe(true);
    expect(shouldIndexRoute('/docs/private/secret', '/', opts)).toBe(false);
    expect(shouldIndexRoute('/blog/tags/release', '/', opts)).toBe(false);
    expect(shouldIndexRoute('/blog/release-v1', '/', opts)).toBe(true);
  });

  it('handles non-root baseUrl correctly', () => {
    expect(shouldIndexRoute('/my-site/docs/getting-started', '/my-site/', DEFAULT_OPTIONS)).toBe(
      true,
    );
    expect(shouldIndexRoute('/my-site/about', '/my-site/', DEFAULT_OPTIONS)).toBe(false);
  });
});

describe('extractSectionsFromHtml', () => {
  const sampleHtml = `
    <!doctype html>
    <html lang="ja">
      <head><title>はじめに | My Docs</title></head>
      <body>
        <main>
          <article>
            <nav class="theme-doc-breadcrumbs">
              <ul>
                <li class="breadcrumbs__item">Home</li>
                <li class="breadcrumbs__item">ガイド</li>
                <li class="breadcrumbs__item">はじめに</li>
              </ul>
            </nav>
            <div class="theme-doc-markdown markdown">
              <header><h1>はじめに</h1></header>
              <p>これはイントロダクションの文章です。</p>
              <h2 id="install">インストール<a class="hash-link" href="#install">#</a></h2>
              <p>パッケージをインストールします。</p>
              <div data-search-ignore="true">このテキストは無視されます</div>
              <h3 id="options">オプション設定<a class="hash-link" href="#options">#</a></h3>
              <p>ngramSize を指定できます。</p>
            </div>
            <footer class="theme-doc-footer">Edit this page</footer>
          </article>
        </main>
        <script>console.log("ignore me")</script>
      </body>
    </html>
  `;

  it('splits a page into section-level documents with #anchor URLs and strips noise', () => {
    const sections = extractSectionsFromHtml(sampleHtml, '/docs/intro');

    expect(sections).toHaveLength(3);

    expect(sections[0]).toMatchObject({
      pageTitle: 'はじめに',
      sectionTitle: '',
      url: '/docs/intro',
      pageUrl: '/docs/intro',
      breadcrumb: ['ガイド', 'はじめに'],
    });
    expect(sections[0].content).toContain('イントロダクション');

    expect(sections[1]).toMatchObject({
      pageTitle: 'はじめに',
      sectionTitle: 'インストール',
      url: '/docs/intro#install',
      pageUrl: '/docs/intro',
    });
    expect(sections[1].content).toContain('パッケージをインストール');
    expect(sections[1].content).not.toContain('無視されます');
    expect(sections[1].sectionTitle).not.toContain('#');

    expect(sections[2]).toMatchObject({
      pageTitle: 'はじめに',
      sectionTitle: 'オプション設定',
      url: '/docs/intro#options',
      pageUrl: '/docs/intro',
    });
    expect(sections[2].content).toContain('ngramSize');
    expect(sections[2].content).not.toContain('Edit this page');
  });
});

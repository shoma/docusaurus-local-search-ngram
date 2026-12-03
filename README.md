# @shoma/docusaurus-local-search-ngram

A lightweight, zero-backend local search plugin for **Docusaurus v3** powered by a configurable **character N-gram index** and **BM25 ranking** — built with first-class **Japanese / CJK** support.

## Features

- **Japanese & CJK Friendly**: Character N-gram indexing (default bigram) with NFKC normalization (handles full-width/half-width characters, Hiragana, Katakana, Kanji, and English without external morphological analyzers).
- **Section-Level Indexing**: Parses built HTML in `postBuild` and splits pages by `h2`/`h3` headings so search results link directly to `#anchor` sections.
- **BM25 Ranking**: Weighted multi-field BM25 scoring across page titles, section headings, and body content, with OR semantics for multi-term queries.
- **Fast Client Experience**: Single compact `search-index.json` preloaded on page idle (`requestIdleCallback`).
- **Accessible Navbar Search UI**: Built-in `@theme/SearchBar` with `⌘K` / `Ctrl+K` shortcut, Arrow/Enter/Escape keyboard navigation, Japanese IME composition handling, snippet `<mark>` highlighting, and Docusaurus light/dark mode support.

## Installation

Configure `.npmrc` to use GitHub Packages for the `@shoma` scope:

```ini
@shoma:registry=https://npm.pkg.github.com
```

Then install the package:

```bash
npm install @shoma/docusaurus-local-search-ngram
```

## Usage

Add `@shoma/docusaurus-local-search-ngram` to `plugins` in your `docusaurus.config.ts`:

```ts
import type { Config } from '@docusaurus/types';

const config: Config = {
  // ...
  plugins: [
    [
      '@shoma/docusaurus-local-search-ngram',
      {
        ngramSize: 2,
        indexDocs: true,
        indexBlog: true,
        indexPages: false,
        placeholder: 'ドキュメントを検索...',
        noResultsText: '該当する結果が見つかりませんでした',
      },
    ],
  ],
};

export default config;
```

Build and serve your site to test search (the index is generated during `docusaurus build`):

```bash
npm run build
npm run serve
```

## Options

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `ngramSize` | `number` | `2` | Character N-gram window size (`1`–`6`). |
| `indexFilename` | `string` | `'search-index.json'` | Output filename written to the Docusaurus build directory. |
| `indexDocs` | `boolean` | `true` | Index routes under `docsRouteBasePath`. |
| `indexBlog` | `boolean` | `true` | Index routes under `blogRouteBasePath`. |
| `indexPages` | `boolean` | `false` | Index standalone pages (`src/pages`). |
| `docsRouteBasePath` | `string \| string[]` | `'/docs'` | Base path(s) for docs. |
| `blogRouteBasePath` | `string \| string[]` | `'/blog'` | Base path(s) for blog. |
| `ignoreRoutes` | `(string \| RegExp)[]` | `[]` | Routes to exclude from indexing. |
| `contentSelector` | `string` | `'article'` | CSS selector for the main content container. |
| `sectionHeadingTags` | `string[]` | `['h2', 'h3']` | Heading tags used to split pages into anchor sections. |
| `maxContentLength` | `number` | `500` | Max characters stored per section for snippets (full text is always indexed). |
| `maxResults` | `number` | `10` | Maximum number of results displayed in the dropdown. |
| `maxResultsPerPage` | `number` | `2` | Maximum number of section results shown from the same page. |
| `fieldWeights` | `{ pageTitle?, sectionTitle?, content? }` | `{ pageTitle: 3.0, sectionTitle: 2.5, content: 1.0 }` | BM25 field weights. |
| `placeholder` | `string` | `'Search...'` | Search input placeholder text. |
| `noResultsText` | `string` | `'No results found'` | Message shown when no results match. |
| `loadingText` | `string` | `'Loading search index...'` | Message shown while loading the index. |

## Excluding Elements from Indexing

Add `data-search-ignore` to any HTML/MDX element to exclude its content from the search index:

```html
<div data-search-ignore>This text will not be indexed.</div>
```

## Development

```bash
npm run typecheck
npm run build
npm test
```

## License

MIT

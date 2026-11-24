# AGENTS.md

Guidance for coding agents working on `docusaurus-local-search-ngram`.

## Project Overview

`docusaurus-local-search-ngram` is a **Docusaurus v3** local search plugin written in **TypeScript** with first-class **Japanese / CJK** support. It parses built HTML during `postBuild` to generate a single compact character N-gram inverted index (`search-index.json`) and provides a navbar `@theme/SearchBar` component ranked with weighted BM25.

## Repository Structure

```text
src/
├── index.ts                 # Docusaurus v3 plugin entry (postBuild, contentLoaded, theme paths)
├── options.ts               # Default options and validateOptions/normalizeOptions
├── types.ts                 # Shared TypeScript interfaces (PluginOptions, SearchIndex, etc.)
├── extractor.ts             # cheerio HTML parser: route filtering & h2/h3 section splitting
├── docusaurus-client.d.ts   # Ambient module declarations for Docusaurus client hooks & CSS modules
├── core/                    # Browser-safe pure TS engine (NO Node.js built-ins allowed)
│   ├── tokenizer.ts         # NFKC normalization, separator splitting, configurable N-grams
│   ├── indexer.ts           # Builds compact SearchIndex with posting tuples & BM25 field lengths
│   └── searcher.ts          # Multi-field BM25 search (OR semantics), per-page cap, snippets
└── theme/SearchBar/         # Docusaurus @theme/SearchBar component (React + CSS Modules)
    ├── index.tsx            # Navbar search bar, idle preload, keyboard nav, IME handling
    ├── highlight.tsx        # Safe <mark> highlighter for dropdown titles and snippets
    └── styles.module.css    # Infima-variable styling for light & dark mode
test/
├── tokenizer.test.ts        # NFKC, Japanese bigrams/trigrams, punctuation, short tokens
├── searcher.test.ts         # Japanese/English search, 1-char Kanji, BM25 ranking, snippets
├── extractor.test.ts        # Route filtering & HTML section/anchor extraction
└── plugin.test.ts           # Option validation & end-to-end postBuild integration test
```

## Key Design Decisions & Invariants

1. **Browser-Safe `src/core/` & `src/theme/`**: Never import Node.js built-ins (`fs`, `path`, etc.) or `cheerio` inside `src/core/` or `src/theme/`. Those modules are bundled into the client browser by Docusaurus.
2. **Build-Time HTML Extraction (`postBuild`)**: Index documents from built HTML in `outDir` (not raw Markdown) so MDX components, heading `#id` anchors, i18n locales, and versioned docs are indexed accurately.
3. **Section-Level Indexing**: Pages are split by `sectionHeadingTags` (default `['h2', 'h3']`) so results link directly to `#anchor` URLs. Limit results per page using `maxResultsPerPage` (default `2`).
4. **Content Scope Defaults**: `indexDocs: true`, `indexBlog: true`, `indexPages: false`. Always exclude `/404`, `/404.html`, `/search`, and elements with `data-search-ignore`.
5. **N-gram & BM25 Semantics**:
   - Default `ngramSize` is `2` (configurable `1`–`6`).
   - Always normalize with `NFKC` + lowercase so full-width ASCII and half-width Katakana match consistently.
   - Space-separated query terms use **OR semantics ranked purely by BM25 score** across weighted fields (`pageTitle`, `sectionTitle`, `content`).
   - Queries shorter than `ngramSize` (e.g., a single Kanji character) fall back to prefix matching against keys in `invertedIndex`.
6. **Client Loading & UX**:
   - Single `search-index.json` preloaded on page idle (`requestIdleCallback` with `setTimeout` fallback) and immediately on focus/`Cmd+K`.
   - Preserve Japanese IME composition guards (`onCompositionStart` / `onCompositionEnd` / `nativeEvent.isComposing`) so pressing Enter to confirm kanji conversion does not trigger navigation.
   - Highlight matches in dropdown snippets only (do not mutate target doc page DOM).
   - Use Docusaurus Infima CSS variables (`--ifm-*`) for light/dark theme compatibility.
7. **Build Asset Copy & Dual CJS/ESM Output**: `npm run build` compiles server/plugin TypeScript to `dist/` (CommonJS) and client `@theme/SearchBar` to `dist/client/` (ESNext via `tsconfig.client.json`), copying `src/theme/SearchBar/styles.module.css` into `dist/client/theme/SearchBar/`. Always preserve `options.id` (default `'default'`) in `validateOptions`.

## Commands

```bash
npm run typecheck   # Type-check with tsc --noEmit
npm run build       # Clean dist/, compile TS, copy CSS module assets
npm test            # Run Vitest unit & integration test suite
npm run test:watch  # Run Vitest in watch mode
```

Always run `npm run typecheck && npm run build && npm test` after making changes.

## Testing Expectations

When modifying tokenization, indexing, ranking, or HTML extraction, add or update tests in `test/` covering:
- Japanese text (Hiragana, Katakana, Kanji), full-width/half-width NFKC normalization, and 1-character queries.
- English and mixed Japanese/English queries.
- Section `#anchor` URL generation and noise stripping (`[data-search-ignore]`, `.hash-link`, nav/footer).
- `postBuild` end-to-end index generation and search verification.

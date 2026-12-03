import type { NormalizedPluginOptions, PluginOptions } from './types';

export const DEFAULT_FIELD_WEIGHTS = {
  pageTitle: 3.0,
  sectionTitle: 2.5,
  content: 1.0,
} as const;

export const DEFAULT_OPTIONS: NormalizedPluginOptions = {
  id: 'default',
  ngramSize: 2,
  indexFilename: 'search-index.json',
  indexDocs: true,
  indexBlog: true,
  indexPages: false,
  docsRouteBasePath: ['/docs'],
  blogRouteBasePath: ['/blog'],
  ignoreRoutes: [],
  contentSelector: 'article',
  sectionHeadingTags: ['h2', 'h3'],
  maxContentLength: 500,
  maxResults: 10,
  maxResultsPerPage: 2,
  fieldWeights: { ...DEFAULT_FIELD_WEIGHTS },
  placeholder: 'Search...',
  noResultsText: 'No results found',
  loadingText: 'Loading search index...',
};

function toStringArray(value: string | string[] | undefined, fallback: string[]): string[] {
  if (value === undefined) {
    return fallback;
  }
  const arr = Array.isArray(value) ? value : [value];
  return arr.map((p) => (p.startsWith('/') ? p : `/${p}`));
}

export function normalizeOptions(options: PluginOptions = {}): NormalizedPluginOptions {
  const ngramSize = options.ngramSize ?? DEFAULT_OPTIONS.ngramSize;
  if (!Number.isInteger(ngramSize) || ngramSize < 1 || ngramSize > 6) {
    throw new Error(
      `[@shoma/docusaurus-local-search-ngram] "ngramSize" must be an integer between 1 and 6, received: ${String(ngramSize)}`,
    );
  }

  const maxResults = options.maxResults ?? DEFAULT_OPTIONS.maxResults;
  if (!Number.isInteger(maxResults) || maxResults < 1) {
    throw new Error(
      `[@shoma/docusaurus-local-search-ngram] "maxResults" must be a positive integer, received: ${String(maxResults)}`,
    );
  }

  const maxResultsPerPage = options.maxResultsPerPage ?? DEFAULT_OPTIONS.maxResultsPerPage;
  if (!Number.isInteger(maxResultsPerPage) || maxResultsPerPage < 1) {
    throw new Error(
      `[@shoma/docusaurus-local-search-ngram] "maxResultsPerPage" must be a positive integer, received: ${String(maxResultsPerPage)}`,
    );
  }

  const maxContentLength = options.maxContentLength ?? DEFAULT_OPTIONS.maxContentLength;
  if (!Number.isInteger(maxContentLength) || maxContentLength < 0) {
    throw new Error(
      `[@shoma/docusaurus-local-search-ngram] "maxContentLength" must be a non-negative integer, received: ${String(maxContentLength)}`,
    );
  }

  return {
    id: options.id ?? DEFAULT_OPTIONS.id,
    ngramSize,
    indexFilename: (options.indexFilename ?? DEFAULT_OPTIONS.indexFilename).replace(/^\/+/, ''),
    indexDocs: options.indexDocs ?? DEFAULT_OPTIONS.indexDocs,
    indexBlog: options.indexBlog ?? DEFAULT_OPTIONS.indexBlog,
    indexPages: options.indexPages ?? DEFAULT_OPTIONS.indexPages,
    docsRouteBasePath: toStringArray(options.docsRouteBasePath, DEFAULT_OPTIONS.docsRouteBasePath),
    blogRouteBasePath: toStringArray(options.blogRouteBasePath, DEFAULT_OPTIONS.blogRouteBasePath),
    ignoreRoutes: options.ignoreRoutes ?? DEFAULT_OPTIONS.ignoreRoutes,
    contentSelector: options.contentSelector ?? DEFAULT_OPTIONS.contentSelector,
    sectionHeadingTags: (options.sectionHeadingTags ?? DEFAULT_OPTIONS.sectionHeadingTags).map(
      (tag) => tag.toLowerCase(),
    ),
    maxContentLength,
    maxResults,
    maxResultsPerPage,
    fieldWeights: {
      pageTitle: options.fieldWeights?.pageTitle ?? DEFAULT_FIELD_WEIGHTS.pageTitle,
      sectionTitle: options.fieldWeights?.sectionTitle ?? DEFAULT_FIELD_WEIGHTS.sectionTitle,
      content: options.fieldWeights?.content ?? DEFAULT_FIELD_WEIGHTS.content,
    },
    placeholder: options.placeholder ?? DEFAULT_OPTIONS.placeholder,
    noResultsText: options.noResultsText ?? DEFAULT_OPTIONS.noResultsText,
    loadingText: options.loadingText ?? DEFAULT_OPTIONS.loadingText,
  };
}

export function validateOptions({
  options,
}: {
  options?: PluginOptions;
}): NormalizedPluginOptions {
  return normalizeOptions(options);
}

export interface FieldWeights {
  pageTitle: number;
  sectionTitle: number;
  content: number;
}

export interface PluginOptions {
  /**
   * Docusaurus plugin instance ID.
   * @default "default"
   */
  id?: string;

  /**
   * N-gram size (character window length).
   * @default 2
   */
  ngramSize?: number;

  /**
   * Output filename for the generated search index in the build directory.
   * @default "search-index.json"
   */
  indexFilename?: string;

  /**
   * Whether to index documentation pages.
   * @default true
   */
  indexDocs?: boolean;

  /**
   * Whether to index blog posts.
   * @default true
   */
  indexBlog?: boolean;

  /**
   * Whether to index standalone pages (src/pages).
   * @default false
   */
  indexPages?: boolean;

  /**
   * Base route path(s) for docs.
   * @default "/docs"
   */
  docsRouteBasePath?: string | string[];

  /**
   * Base route path(s) for blog.
   * @default "/blog"
   */
  blogRouteBasePath?: string | string[];

  /**
   * Route paths or patterns to exclude from indexing.
   * @default []
   */
  ignoreRoutes?: Array<string | RegExp>;

  /**
   * CSS selector for the main content container in built HTML.
   * @default "article"
   */
  contentSelector?: string;

  /**
   * Heading tags used to split a page into searchable sections.
   * @default ["h2", "h3"]
   */
  sectionHeadingTags?: string[];

  /**
   * Maximum character length of section content stored in the JSON index for snippets.
   * Full section text is always indexed for scoring.
   * @default 500
   */
  maxContentLength?: number;

  /**
   * Maximum number of search results returned in the UI.
   * @default 10
   */
  maxResults?: number;

  /**
   * Maximum number of section results shown from the same page.
   * @default 2
   */
  maxResultsPerPage?: number;

  /**
   * Field weights for BM25 scoring.
   */
  fieldWeights?: Partial<FieldWeights>;

  /**
   * Placeholder text for the search input.
   * @default "Search..."
   */
  placeholder?: string;

  /**
   * Message displayed when no results match the query.
   * @default "No results found"
   */
  noResultsText?: string;

  /**
   * Message displayed while the search index is loading.
   * @default "Loading search index..."
   */
  loadingText?: string;
}

export interface NormalizedPluginOptions {
  id: string;
  ngramSize: number;
  indexFilename: string;
  indexDocs: boolean;
  indexBlog: boolean;
  indexPages: boolean;
  docsRouteBasePath: string[];
  blogRouteBasePath: string[];
  ignoreRoutes: Array<string | RegExp>;
  contentSelector: string;
  sectionHeadingTags: string[];
  maxContentLength: number;
  maxResults: number;
  maxResultsPerPage: number;
  fieldWeights: FieldWeights;
  placeholder: string;
  noResultsText: string;
  loadingText: string;
}

export interface SectionDocument {
  pageTitle: string;
  sectionTitle: string;
  url: string;
  pageUrl: string;
  content: string;
  breadcrumb?: string[];
}

export interface IndexedDocument {
  id: number;
  pageTitle: string;
  sectionTitle: string;
  url: string;
  pageUrl: string;
  content: string;
  breadcrumb?: string[];
}

/**
 * Compact posting tuple:
 * [docId, pageTitleTf, sectionTitleTf, contentTf]
 */
export type Posting = [number, number, number, number];

export interface SearchIndex {
  version: 1;
  ngramSize: number;
  docs: IndexedDocument[];
  avgFieldLength: {
    pageTitle: number;
    sectionTitle: number;
    content: number;
  };
  fieldLengths: {
    pageTitle: number[];
    sectionTitle: number[];
    content: number[];
  };
  invertedIndex: Record<string, Posting[]>;
}

export interface SearchOptions {
  maxResults?: number;
  maxResultsPerPage?: number;
  fieldWeights?: Partial<FieldWeights>;
  snippetLength?: number;
  k1?: number;
  b?: number;
}

export interface SearchResult {
  doc: IndexedDocument;
  score: number;
  snippet: string;
  matchedTerms: string[];
}

export interface PluginGlobalData {
  indexFilename: string;
  maxResults: number;
  maxResultsPerPage: number;
  fieldWeights: FieldWeights;
  placeholder: string;
  noResultsText: string;
  loadingText: string;
}

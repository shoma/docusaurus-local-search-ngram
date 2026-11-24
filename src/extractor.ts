import fs from 'fs';
import path from 'path';
import * as cheerio from 'cheerio';
import type { AnyNode, Element } from 'domhandler';
import type { NormalizedPluginOptions, SectionDocument } from './types';

const NOISE_SELECTORS = [
  'script',
  'style',
  'noscript',
  'svg',
  'nav',
  'footer',
  '.pagination-nav',
  '.theme-doc-toc-mobile',
  '.theme-doc-footer',
  '.theme-doc-breadcrumbs',
  '.breadcrumbs',
  '.hash-link',
  '.clean-btn',
  'button[aria-label="Copy code to clipboard"]',
  '[data-search-ignore]',
].join(', ');

function cleanWhitespace(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

function normalizeRoute(routePath: string, baseUrl: string): string {
  let route = routePath;
  const normalizedBase = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;
  if (normalizedBase && normalizedBase !== '/' && route.startsWith(normalizedBase)) {
    route = route.slice(normalizedBase.length) || '/';
  }
  if (!route.startsWith('/')) {
    route = `/${route}`;
  }
  return route;
}

function matchesBasePath(route: string, basePaths: string[]): boolean {
  for (const base of basePaths) {
    const cleanBase = base.endsWith('/') && base.length > 1 ? base.slice(0, -1) : base;
    if (cleanBase === '/') {
      return true;
    }
    if (route === cleanBase || route.startsWith(`${cleanBase}/`)) {
      return true;
    }
  }
  return false;
}

/**
 * Determine whether a Docusaurus route should be indexed based on plugin options.
 */
export function shouldIndexRoute(
  routePath: string,
  baseUrl: string,
  options: Pick<
    NormalizedPluginOptions,
    'indexDocs' | 'indexBlog' | 'indexPages' | 'docsRouteBasePath' | 'blogRouteBasePath' | 'ignoreRoutes'
  >,
): boolean {
  const route = normalizeRoute(routePath, baseUrl);

  // Always skip 404 and search routes
  if (route === '/404.html' || route === '/404' || route === '/search' || route === '/search/') {
    return false;
  }

  for (const pattern of options.ignoreRoutes) {
    if (typeof pattern === 'string') {
      if (route === pattern || route.startsWith(pattern)) {
        return false;
      }
    } else if (pattern instanceof RegExp && pattern.test(route)) {
      return false;
    }
  }

  const isDocs = matchesBasePath(route, options.docsRouteBasePath);
  const isBlog = matchesBasePath(route, options.blogRouteBasePath);

  if (isDocs) {
    return options.indexDocs;
  }
  if (isBlog) {
    return options.indexBlog;
  }
  return options.indexPages;
}

/**
 * Resolve the generated HTML file path in `outDir` for a given Docusaurus route.
 */
export function resolveHtmlFilePath(
  outDir: string,
  routePath: string,
  baseUrl: string,
): string | null {
  const relRoute = normalizeRoute(routePath, baseUrl).replace(/^\/+/, '').replace(/\/+$/, '');

  const candidates: string[] = [];
  if (!relRoute) {
    candidates.push(path.join(outDir, 'index.html'));
  } else if (relRoute.endsWith('.html')) {
    candidates.push(path.join(outDir, relRoute));
  } else {
    candidates.push(path.join(outDir, relRoute, 'index.html'));
    candidates.push(path.join(outDir, `${relRoute}.html`));
  }

  for (const candidate of candidates) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return candidate;
    }
  }

  return null;
}

export interface ExtractHtmlOptions {
  contentSelector?: string;
  sectionHeadingTags?: string[];
}

/**
 * Extract section-level documents from a built Docusaurus HTML page.
 * Splits content by `sectionHeadingTags` (default: h2, h3) so each section
 * links directly to its `#anchor` URL.
 */
export function extractSectionsFromHtml(
  html: string,
  pageUrl: string,
  options: ExtractHtmlOptions = {},
): SectionDocument[] {
  const contentSelector = options.contentSelector ?? 'article';
  const headingTags = new Set(
    (options.sectionHeadingTags ?? ['h2', 'h3']).map((t) => t.toLowerCase()),
  );

  const $ = cheerio.load(html);

  // Extract breadcrumbs before removing nav/breadcrumb elements
  const breadcrumb: string[] = [];
  $('.breadcrumbs__item').each((_, el) => {
    const label = cleanWhitespace($(el).text());
    if (label && label !== 'Home') {
      breadcrumb.push(label);
    }
  });

  // Extract page title from h1 first, falling back to <title>
  let pageTitle =
    cleanWhitespace($(`${contentSelector} h1`).first().text()) ||
    cleanWhitespace($('main h1').first().text()) ||
    cleanWhitespace($('h1').first().text());

  if (!pageTitle) {
    const rawTitle = cleanWhitespace($('title').first().text());
    pageTitle = rawTitle.split('|')[0]?.trim() || rawTitle;
  }

  // Locate main content container
  let container = $(contentSelector).first();
  if (container.length === 0) {
    container = $('main').first();
  }
  if (container.length === 0) {
    container = $('body').first();
  }
  if (container.length === 0) {
    return [];
  }

  // Clone and strip non-content noise
  const working = container.clone();
  working.find(NOISE_SELECTORS).remove();

  interface MutableSection {
    sectionTitle: string;
    anchorId?: string;
    chunks: string[];
  }

  const sections: MutableSection[] = [
    {
      sectionTitle: '',
      chunks: [],
    },
  ];

  const hasHeadingDescendant = (el: Element): boolean => {
    const selector = Array.from(headingTags).join(', ');
    return selector.length > 0 && $(el).find(selector).length > 0;
  };

  const walk = (node: AnyNode): void => {
    if (node.type === 'text') {
      const text = cleanWhitespace(node.data ?? '');
      if (text) {
        sections[sections.length - 1].chunks.push(text);
      }
      return;
    }

    if (node.type !== 'tag') {
      return;
    }

    const tagName = node.name.toLowerCase();

    // Skip h1 since it is already captured as pageTitle
    if (tagName === 'h1') {
      return;
    }

    // Start a new section on h2 / h3 (configured heading tags)
    if (headingTags.has(tagName)) {
      const headingEl = $(node);
      const sectionTitle = cleanWhitespace(headingEl.text());
      const anchorId = headingEl.attr('id')?.trim() || undefined;
      if (sectionTitle) {
        sections.push({
          sectionTitle,
          anchorId,
          chunks: [],
        });
      }
      return;
    }

    // If this element contains section headings inside it, traverse its children
    // so we preserve exact document order across nested wrappers (e.g. .markdown, section, div).
    if (hasHeadingDescendant(node)) {
      for (const child of node.children ?? []) {
        walk(child);
      }
      return;
    }

    // Leaf block/inline element with no nested section headings: collect its text cleanly
    const text = cleanWhitespace($(node).text());
    if (text) {
      sections[sections.length - 1].chunks.push(text);
    }
  };

  for (const child of working.contents().toArray()) {
    walk(child);
  }

  const result: SectionDocument[] = [];
  for (const sec of sections) {
    const content = cleanWhitespace(sec.chunks.join(' '));
    if (!sec.sectionTitle && !content) {
      continue;
    }
    const url = sec.anchorId ? `${pageUrl}#${sec.anchorId}` : pageUrl;
    result.push({
      pageTitle,
      sectionTitle: sec.sectionTitle,
      url,
      pageUrl,
      content,
      breadcrumb: breadcrumb.length > 0 ? breadcrumb : undefined,
    });
  }

  // If the page had a title but no body text/sections, still index the page title
  if (result.length === 0 && pageTitle) {
    result.push({
      pageTitle,
      sectionTitle: '',
      url: pageUrl,
      pageUrl,
      content: '',
      breadcrumb: breadcrumb.length > 0 ? breadcrumb : undefined,
    });
  }

  return result;
}

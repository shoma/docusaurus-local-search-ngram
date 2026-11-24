import { countNgrams, generateNgrams } from './tokenizer';
import type { IndexedDocument, Posting, SearchIndex, SectionDocument } from '../types';

export interface BuildIndexOptions {
  ngramSize?: number;
  maxContentLength?: number;
}

function truncateContent(text: string, maxLength: number): string {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (maxLength <= 0 || cleaned.length <= maxLength) {
    return cleaned;
  }
  return `${cleaned.slice(0, maxLength).trimEnd()}…`;
}

/**
 * Build a compact, BM25-ready N-gram inverted index from extracted section documents.
 */
export function buildIndex(
  sections: SectionDocument[],
  options: BuildIndexOptions = {},
): SearchIndex {
  const ngramSize = options.ngramSize ?? 2;
  const maxContentLength = options.maxContentLength ?? 500;

  const docs: IndexedDocument[] = [];
  const pageTitleLengths: number[] = [];
  const sectionTitleLengths: number[] = [];
  const contentLengths: number[] = [];

  const invertedMap = new Map<string, Posting[]>();

  let totalPageTitleLength = 0;
  let totalSectionTitleLength = 0;
  let totalContentLength = 0;

  for (let docId = 0; docId < sections.length; docId++) {
    const section = sections[docId];

    const pageTitleNgrams = generateNgrams(section.pageTitle, ngramSize);
    const sectionTitleNgrams = generateNgrams(section.sectionTitle, ngramSize);
    const contentNgrams = generateNgrams(section.content, ngramSize);

    pageTitleLengths.push(pageTitleNgrams.length);
    sectionTitleLengths.push(sectionTitleNgrams.length);
    contentLengths.push(contentNgrams.length);

    totalPageTitleLength += pageTitleNgrams.length;
    totalSectionTitleLength += sectionTitleNgrams.length;
    totalContentLength += contentNgrams.length;

    const pageTitleCounts = countNgrams(pageTitleNgrams);
    const sectionTitleCounts = countNgrams(sectionTitleNgrams);
    const contentCounts = countNgrams(contentNgrams);

    const allTokens = new Set<string>([
      ...pageTitleCounts.keys(),
      ...sectionTitleCounts.keys(),
      ...contentCounts.keys(),
    ]);

    for (const token of allTokens) {
      const posting: Posting = [
        docId,
        pageTitleCounts.get(token) ?? 0,
        sectionTitleCounts.get(token) ?? 0,
        contentCounts.get(token) ?? 0,
      ];
      let postings = invertedMap.get(token);
      if (!postings) {
        postings = [];
        invertedMap.set(token, postings);
      }
      postings.push(posting);
    }

    const indexedDoc: IndexedDocument = {
      id: docId,
      pageTitle: section.pageTitle,
      sectionTitle: section.sectionTitle,
      url: section.url,
      pageUrl: section.pageUrl,
      content: truncateContent(section.content, maxContentLength),
    };
    if (section.breadcrumb && section.breadcrumb.length > 0) {
      indexedDoc.breadcrumb = section.breadcrumb;
    }

    docs.push(indexedDoc);
  }

  const docCount = docs.length || 1;
  const invertedIndex: Record<string, Posting[]> = Object.create(null);
  for (const [token, postings] of invertedMap.entries()) {
    invertedIndex[token] = postings;
  }

  return {
    version: 1,
    ngramSize,
    docs,
    avgFieldLength: {
      pageTitle: totalPageTitleLength / docCount,
      sectionTitle: totalSectionTitleLength / docCount,
      content: totalContentLength / docCount,
    },
    fieldLengths: {
      pageTitle: pageTitleLengths,
      sectionTitle: sectionTitleLengths,
      content: contentLengths,
    },
    invertedIndex,
  };
}

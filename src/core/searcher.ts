import { DEFAULT_FIELD_WEIGHTS } from '../options';
import { generateNgrams, normalizeText, splitQueryTerms } from './tokenizer';
import type { SearchIndex, SearchOptions, SearchResult } from '../types';

const DEFAULT_K1 = 1.2;
const DEFAULT_B = 0.75;
const DEFAULT_SNIPPET_LENGTH = 140;

function computeIdf(totalDocs: number, docFreq: number): number {
  return Math.log(1 + (totalDocs - docFreq + 0.5) / (docFreq + 0.5));
}

function computeBm25TermScore(
  tf: number,
  fieldLength: number,
  avgFieldLength: number,
  idf: number,
  k1: number,
  b: number,
): number {
  if (tf <= 0 || avgFieldLength <= 0) {
    return 0;
  }
  const denominator = tf + k1 * (1 - b + b * (fieldLength / avgFieldLength));
  return idf * ((tf * (k1 + 1)) / denominator);
}

/**
 * Create a focused text snippet around the first matching query term.
 */
export function buildSnippet(
  content: string,
  matchedTerms: string[],
  maxLength = DEFAULT_SNIPPET_LENGTH,
): string {
  if (!content) {
    return '';
  }
  if (content.length <= maxLength) {
    return content;
  }

  const normalizedContent = normalizeText(content);
  let firstMatchIndex = -1;

  for (const term of matchedTerms) {
    const idx = normalizedContent.indexOf(term);
    if (idx !== -1 && (firstMatchIndex === -1 || idx < firstMatchIndex)) {
      firstMatchIndex = idx;
    }
  }

  if (firstMatchIndex === -1) {
    return `${content.slice(0, maxLength).trimEnd()}…`;
  }

  const halfWindow = Math.floor(maxLength / 2);
  let start = Math.max(0, firstMatchIndex - Math.floor(halfWindow * 0.6));
  let end = Math.min(content.length, start + maxLength);

  if (end === content.length) {
    start = Math.max(0, end - maxLength);
  }

  const prefix = start > 0 ? '…' : '';
  const suffix = end < content.length ? '…' : '';
  return `${prefix}${content.slice(start, end).trim()}${suffix}`;
}

/**
 * Search the N-gram inverted index using BM25 scoring with OR semantics across
 * space-separated query terms.
 */
export function search(
  index: SearchIndex,
  query: string,
  options: SearchOptions = {},
): SearchResult[] {
  const terms = splitQueryTerms(query);
  if (terms.length === 0 || index.docs.length === 0) {
    return [];
  }

  const maxResults = options.maxResults ?? 10;
  const maxResultsPerPage = options.maxResultsPerPage ?? 2;
  const snippetLength = options.snippetLength ?? DEFAULT_SNIPPET_LENGTH;
  const k1 = options.k1 ?? DEFAULT_K1;
  const b = options.b ?? DEFAULT_B;

  const weights = {
    pageTitle: options.fieldWeights?.pageTitle ?? DEFAULT_FIELD_WEIGHTS.pageTitle,
    sectionTitle: options.fieldWeights?.sectionTitle ?? DEFAULT_FIELD_WEIGHTS.sectionTitle,
    content: options.fieldWeights?.content ?? DEFAULT_FIELD_WEIGHTS.content,
  };

  // Expand query terms into index tokens.
  // For terms shorter than ngramSize (e.g., 1-character Japanese Kanji when ngramSize=2),
  // match exact short tokens as well as index n-grams starting with that prefix.
  const queryTokens = new Set<string>();
  let allIndexKeys: string[] | null = null;

  for (const term of terms) {
    const charLen = Array.from(term).length;
    if (charLen >= index.ngramSize) {
      for (const ng of generateNgrams(term, index.ngramSize)) {
        queryTokens.add(ng);
      }
    } else {
      if (index.invertedIndex[term]) {
        queryTokens.add(term);
      }
      if (!allIndexKeys) {
        allIndexKeys = Object.keys(index.invertedIndex);
      }
      for (const key of allIndexKeys) {
        if (key.startsWith(term)) {
          queryTokens.add(key);
        }
      }
    }
  }

  if (queryTokens.size === 0) {
    return [];
  }

  const totalDocs = index.docs.length;
  const scores = new Map<number, number>();

  for (const token of queryTokens) {
    const postings = index.invertedIndex[token];
    if (!postings || postings.length === 0) {
      continue;
    }

    const idf = computeIdf(totalDocs, postings.length);

    for (const [docId, pageTitleTf, sectionTitleTf, contentTf] of postings) {
      let tokenScore = 0;

      if (pageTitleTf > 0) {
        tokenScore +=
          weights.pageTitle *
          computeBm25TermScore(
            pageTitleTf,
            index.fieldLengths.pageTitle[docId],
            index.avgFieldLength.pageTitle,
            idf,
            k1,
            b,
          );
      }

      if (sectionTitleTf > 0) {
        tokenScore +=
          weights.sectionTitle *
          computeBm25TermScore(
            sectionTitleTf,
            index.fieldLengths.sectionTitle[docId],
            index.avgFieldLength.sectionTitle,
            idf,
            k1,
            b,
          );
      }

      if (contentTf > 0) {
        tokenScore +=
          weights.content *
          computeBm25TermScore(
            contentTf,
            index.fieldLengths.content[docId],
            index.avgFieldLength.content,
            idf,
            k1,
            b,
          );
      }

      if (tokenScore > 0) {
        scores.set(docId, (scores.get(docId) ?? 0) + tokenScore);
      }
    }
  }

  if (scores.size === 0) {
    return [];
  }

  const ranked = Array.from(scores.entries()).sort((a, b) => b[1] - a[1]);

  const results: SearchResult[] = [];
  const perPageCount = new Map<string, number>();

  for (const [docId, score] of ranked) {
    const doc = index.docs[docId];
    const pageKey = doc.pageUrl || doc.url;
    const currentCount = perPageCount.get(pageKey) ?? 0;

    if (currentCount >= maxResultsPerPage) {
      continue;
    }

    perPageCount.set(pageKey, currentCount + 1);
    results.push({
      doc,
      score,
      snippet: buildSnippet(doc.content, terms, snippetLength),
      matchedTerms: terms,
    });

    if (results.length >= maxResults) {
      break;
    }
  }

  return results;
}

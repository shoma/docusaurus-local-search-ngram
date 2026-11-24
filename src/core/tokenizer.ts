/**
 * Characters treated as segment separators during N-gram generation.
 * Preserves Unicode letters, numbers, Japanese Hiragana/Katakana/Kanji,
 * prolonged sound mark (ー), iteration marks (々), etc.
 */
const SEPARATOR_REGEX = /[\s\u3000!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~、。・「」『』【】（）〔〕［］｛｝〈〉《》！？：；…―‐‑–—]+/g;

/**
 * Normalize text for consistent Japanese & multilingual N-gram indexing/search:
 * - NFKC normalization (full-width ASCII -> half-width, half-width Katakana -> full-width)
 * - Lowercase
 * - Collapse whitespace
 */
export function normalizeText(text: string): string {
  return text.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();
}

/**
 * Split a query string into normalized space-separated terms.
 */
export function splitQueryTerms(query: string): string[] {
  const normalized = normalizeText(query);
  if (!normalized) {
    return [];
  }
  return normalized
    .split(SEPARATOR_REGEX)
    .map((term) => term.trim())
    .filter((term) => term.length > 0);
}

/**
 * Generate character N-grams from text.
 *
 * - Text is NFKC-normalized and lowercased.
 * - Split on whitespace and punctuation so N-grams do not bridge unrelated tokens.
 * - Segments shorter than `ngramSize` are preserved as-is so short tokens (e.g., 1-char Kanji)
 *   remain searchable.
 */
export function generateNgrams(text: string, ngramSize = 2): string[] {
  if (!text) {
    return [];
  }
  const normalized = normalizeText(text);
  if (!normalized) {
    return [];
  }

  const segments = normalized.split(SEPARATOR_REGEX).filter((s) => s.length > 0);
  const ngrams: string[] = [];

  for (const segment of segments) {
    const chars = Array.from(segment);
    if (chars.length <= ngramSize) {
      ngrams.push(segment);
      continue;
    }
    for (let i = 0; i <= chars.length - ngramSize; i++) {
      ngrams.push(chars.slice(i, i + ngramSize).join(''));
    }
  }

  return ngrams;
}

/**
 * Count term frequencies for an array of N-gram tokens.
 */
export function countNgrams(ngrams: string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const token of ngrams) {
    counts.set(token, (counts.get(token) ?? 0) + 1);
  }
  return counts;
}

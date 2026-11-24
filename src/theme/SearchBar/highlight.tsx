import React from 'react';

interface HighlightTextProps {
  text: string;
  terms: string[];
  className?: string;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Render text with matched query terms wrapped in <mark> elements.
 */
export function HighlightText({
  text,
  terms,
  className,
}: HighlightTextProps): React.JSX.Element {
  if (!text || terms.length === 0) {
    return <>{text}</>;
  }

  // Sort longer terms first so overlapping terms highlight the longest match
  const uniqueTerms = Array.from(new Set(terms.filter((t) => t.length > 0))).sort(
    (a, b) => b.length - a.length,
  );

  if (uniqueTerms.length === 0) {
    return <>{text}</>;
  }

  const pattern = new RegExp(`(${uniqueTerms.map(escapeRegExp).join('|')})`, 'gi');
  const parts = text.split(pattern);

  return (
    <>
      {parts.map((part, idx) =>
        idx % 2 === 1 ? (
          <mark key={idx} className={className}>
            {part}
          </mark>
        ) : (
          <React.Fragment key={idx}>{part}</React.Fragment>
        ),
      )}
    </>
  );
}

import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useHistory } from '@docusaurus/router';
import useBaseUrl from '@docusaurus/useBaseUrl';
import { usePluginData } from '@docusaurus/useGlobalData';
import { search } from '../../core/searcher';
import type { PluginGlobalData, SearchIndex, SearchResult } from '../../types';
import { HighlightText } from './highlight';
import styles from './styles.module.css';

const PLUGIN_NAME = '@shoma/docusaurus-local-search-ngram';

const FALLBACK_DATA: PluginGlobalData = {
  indexFilename: 'search-index.json',
  maxResults: 10,
  maxResultsPerPage: 2,
  fieldWeights: {
    pageTitle: 3.0,
    sectionTitle: 2.5,
    content: 1.0,
  },
  placeholder: 'Search...',
  noResultsText: 'No results found',
  loadingText: 'Loading search index...',
};

let cachedIndex: SearchIndex | null = null;
let inflightPromise: Promise<SearchIndex | null> | null = null;

async function fetchSearchIndex(url: string): Promise<SearchIndex | null> {
  if (cachedIndex) {
    return cachedIndex;
  }
  if (!inflightPromise) {
    inflightPromise = fetch(url)
      .then((res) => {
        if (!res.ok) {
          return null;
        }
        return res.json() as Promise<SearchIndex>;
      })
      .then((data) => {
        if (data && data.version === 1) {
          cachedIndex = data;
          return data;
        }
        return null;
      })
      .catch(() => null)
      .finally(() => {
        inflightPromise = null;
      });
  }
  return inflightPromise;
}

export default function SearchBar(): React.JSX.Element {
  const pluginData =
    (usePluginData(PLUGIN_NAME) as PluginGlobalData | undefined) ?? FALLBACK_DATA;
  const indexUrl = useBaseUrl(`/${pluginData.indexFilename}`);
  const history = useHistory();

  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [indexUnavailable, setIndexUnavailable] = useState(false);
  const [searchIndex, setSearchIndex] = useState<SearchIndex | null>(() => cachedIndex);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [isMac, setIsMac] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const isComposingRef = useRef(false);
  const listboxId = useId();

  const loadIndex = useCallback(async () => {
    if (cachedIndex) {
      setSearchIndex(cachedIndex);
      setIndexUnavailable(false);
      return;
    }
    setIsLoading(true);
    const loaded = await fetchSearchIndex(indexUrl);
    setIsLoading(false);
    if (loaded) {
      setSearchIndex(loaded);
      setIndexUnavailable(false);
    } else {
      setIndexUnavailable(true);
    }
  }, [indexUrl]);

  // Detect macOS for shortcut badge
  useEffect(() => {
    if (typeof navigator !== 'undefined') {
      setIsMac(/Mac|iPod|iPhone|iPad/i.test(navigator.platform || navigator.userAgent));
    }
  }, []);

  // Preload search index on page idle
  useEffect(() => {
    if (cachedIndex) {
      return;
    }
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    if (typeof w.requestIdleCallback === 'function') {
      const idleId = w.requestIdleCallback(() => {
        void loadIndex();
      }, { timeout: 3000 });
      return () => {
        w.cancelIdleCallback?.(idleId);
      };
    }

    const timerId = window.setTimeout(() => {
      void loadIndex();
    }, 1000);
    return () => {
      window.clearTimeout(timerId);
    };
  }, [loadIndex]);

  // Global Cmd/Ctrl + K shortcut
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
        setIsOpen(true);
        void loadIndex();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [loadIndex]);

  // Close dropdown on outside click
  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, []);

  const results: SearchResult[] = useMemo(() => {
    if (!searchIndex || !query.trim()) {
      return [];
    }
    return search(searchIndex, query, {
      maxResults: pluginData.maxResults,
      maxResultsPerPage: pluginData.maxResultsPerPage,
      fieldWeights: pluginData.fieldWeights,
    });
  }, [searchIndex, query, pluginData.maxResults, pluginData.maxResultsPerPage, pluginData.fieldWeights]);

  useEffect(() => {
    setActiveIndex(results.length > 0 ? 0 : -1);
  }, [results]);

  const navigateToResult = useCallback(
    (result: SearchResult) => {
      setIsOpen(false);
      history.push(result.doc.url);
    },
    [history],
  );

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    // Do not intercept Enter/navigation while Japanese IME composition is active
    if (isComposingRef.current || event.nativeEvent.isComposing) {
      return;
    }

    if (event.key === 'ArrowDown') {
      if (results.length > 0) {
        event.preventDefault();
        setIsOpen(true);
        setActiveIndex((prev) => (prev + 1) % results.length);
      }
    } else if (event.key === 'ArrowUp') {
      if (results.length > 0) {
        event.preventDefault();
        setIsOpen(true);
        setActiveIndex((prev) => (prev <= 0 ? results.length - 1 : prev - 1));
      }
    } else if (event.key === 'Enter') {
      if (isOpen && activeIndex >= 0 && activeIndex < results.length) {
        event.preventDefault();
        navigateToResult(results[activeIndex]);
      }
    } else if (event.key === 'Escape') {
      event.preventDefault();
      setIsOpen(false);
      inputRef.current?.blur();
    }
  };

  const showDropdown = isOpen && query.trim().length > 0;
  const activeOptionId =
    showDropdown && activeIndex >= 0 ? `${listboxId}-option-${activeIndex}` : undefined;

  return (
    <div ref={containerRef} className={styles.searchContainer}>
      <div className={styles.inputWrapper}>
        <svg
          className={styles.searchIcon}
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="11" cy="11" r="8" />
          <path d="m21 21-4.3-4.3" />
        </svg>

        <input
          ref={inputRef}
          type="search"
          className={styles.searchInput}
          value={query}
          placeholder={pluginData.placeholder}
          aria-label={pluginData.placeholder}
          role="combobox"
          aria-expanded={showDropdown}
          aria-controls={listboxId}
          aria-activedescendant={activeOptionId}
          aria-autocomplete="list"
          autoComplete="off"
          spellCheck={false}
          onFocus={() => {
            setIsOpen(true);
            void loadIndex();
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
          }}
          onCompositionStart={() => {
            isComposingRef.current = true;
          }}
          onCompositionEnd={() => {
            isComposingRef.current = false;
          }}
          onKeyDown={handleKeyDown}
        />

        {query ? (
          <button
            type="button"
            className={styles.clearButton}
            aria-label="Clear search"
            onClick={() => {
              setQuery('');
              setActiveIndex(-1);
              inputRef.current?.focus();
            }}
          >
            ×
          </button>
        ) : (
          <kbd className={styles.shortcutBadge} aria-hidden="true">
            {isMac ? '⌘K' : 'Ctrl K'}
          </kbd>
        )}
      </div>

      {showDropdown && (
        <div id={listboxId} role="listbox" className={styles.dropdown}>
          {isLoading ? (
            <div className={styles.statusMessage}>{pluginData.loadingText}</div>
          ) : indexUnavailable ? (
            <div className={styles.statusMessage}>
              Search index is generated during <code>docusaurus build</code>.
            </div>
          ) : results.length === 0 ? (
            <div className={styles.statusMessage}>{pluginData.noResultsText}</div>
          ) : (
            results.map((result, idx) => {
              const isSelected = idx === activeIndex;
              return (
                <a
                  key={`${result.doc.id}-${result.doc.url}`}
                  id={`${listboxId}-option-${idx}`}
                  role="option"
                  aria-selected={isSelected}
                  href={result.doc.url}
                  className={`${styles.resultItem} ${isSelected ? styles.resultItemActive : ''}`}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={(e) => {
                    e.preventDefault();
                    navigateToResult(result);
                  }}
                >
                  <div className={styles.resultHeader}>
                    <span className={styles.resultTitle}>
                      <HighlightText
                        text={result.doc.pageTitle || result.doc.url}
                        terms={result.matchedTerms}
                        className={styles.highlight}
                      />
                    </span>
                    {result.doc.sectionTitle && (
                      <span className={styles.resultSection}>
                        #{' '}
                        <HighlightText
                          text={result.doc.sectionTitle}
                          terms={result.matchedTerms}
                          className={styles.highlight}
                        />
                      </span>
                    )}
                  </div>
                  {result.snippet && (
                    <div className={styles.resultSnippet}>
                      <HighlightText
                        text={result.snippet}
                        terms={result.matchedTerms}
                        className={styles.highlight}
                      />
                    </div>
                  )}
                </a>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

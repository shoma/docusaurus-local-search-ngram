import fs from 'fs';
import path from 'path';
import type { LoadContext, Plugin } from '@docusaurus/types';
import { buildIndex } from './core/indexer';
import { extractSectionsFromHtml, resolveHtmlFilePath, shouldIndexRoute } from './extractor';
import { normalizeOptions, validateOptions } from './options';
import type { PluginGlobalData, PluginOptions, SectionDocument } from './types';

export { validateOptions };
export { buildIndex } from './core/indexer';
export { search, buildSnippet } from './core/searcher';
export { generateNgrams, normalizeText, splitQueryTerms, countNgrams } from './core/tokenizer';
export { extractSectionsFromHtml, shouldIndexRoute, resolveHtmlFilePath } from './extractor';
export type {
  FieldWeights,
  IndexedDocument,
  NormalizedPluginOptions,
  PluginGlobalData,
  PluginOptions,
  Posting,
  SearchIndex,
  SearchOptions,
  SearchResult,
  SectionDocument,
} from './types';

export default function docusaurusSearchNgram(
  context: LoadContext,
  rawOptions?: PluginOptions,
): Plugin<void> {
  const options = normalizeOptions(rawOptions);

  return {
    name: '@shoma/docusaurus-local-search-ngram',

    getThemePath() {
      return path.resolve(__dirname, './client/theme');
    },

    getTypeScriptThemePath() {
      return path.resolve(__dirname, '../src/theme');
    },

    async contentLoaded({ actions }) {
      const globalData: PluginGlobalData = {
        indexFilename: options.indexFilename,
        maxResults: options.maxResults,
        maxResultsPerPage: options.maxResultsPerPage,
        fieldWeights: options.fieldWeights,
        placeholder: options.placeholder,
        noResultsText: options.noResultsText,
        loadingText: options.loadingText,
      };
      actions.setGlobalData(globalData);
    },

    async postBuild({ outDir, routesPaths, baseUrl }) {
      const allSections: SectionDocument[] = [];
      const visitedFiles = new Set<string>();

      for (const routePath of routesPaths) {
        if (!shouldIndexRoute(routePath, baseUrl, options)) {
          continue;
        }

        const htmlFilePath = resolveHtmlFilePath(outDir, routePath, baseUrl);
        if (!htmlFilePath || visitedFiles.has(htmlFilePath)) {
          continue;
        }
        visitedFiles.add(htmlFilePath);

        const html = fs.readFileSync(htmlFilePath, 'utf-8');
        const sections = extractSectionsFromHtml(html, routePath, {
          contentSelector: options.contentSelector,
          sectionHeadingTags: options.sectionHeadingTags,
        });
        allSections.push(...sections);
      }

      const searchIndex = buildIndex(allSections, {
        ngramSize: options.ngramSize,
        maxContentLength: options.maxContentLength,
      });

      const outputPath = path.join(outDir, options.indexFilename);
      fs.mkdirSync(path.dirname(outputPath), { recursive: true });
      fs.writeFileSync(outputPath, JSON.stringify(searchIndex), 'utf-8');
    },
  };
}

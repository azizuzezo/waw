import { commonDict } from './common';
import { marketingPagesDict } from './marketingPages';
import { authDict } from './auth';
import { tasksDict } from './tasks';
import { appLayoutDict } from './appLayout';
import { apiDocsDict } from './apiDocs';

type NamespaceDict = Record<string, string>;
type LocaleDict = Record<string, NamespaceDict>;

/**
 * Aggregates every per-namespace dictionary into one lookup table keyed by
 * namespace. Add a new namespace here after creating its file.
 */
export const dictionaries: Record<'en', LocaleDict> = {
  en: {
    common: commonDict.en,
    marketingPages: marketingPagesDict.en,
    auth: authDict.en,
    tasks: tasksDict.en,
    appLayout: appLayoutDict.en,
    apiDocs: apiDocsDict.en,
  },
};

import { commonDict } from './common';
import { marketingFeaturesDict } from './marketingFeatures';
import { marketingPagesDict } from './marketingPages';
import { authDict } from './auth';
import { dashboardDict } from './dashboard';
import { projectsDict } from './projects';
import { tasksDict } from './tasks';
import { calendarDict } from './calendar';
import { notesDict } from './notes';
import { teamDict } from './team';
import { settingsDict } from './settings';
import { inboxDict } from './inbox';
import { meetingsDict } from './meetings';
import { appLayoutDict } from './appLayout';
import { landingDict } from './landing';
import { tourDict } from './tour';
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
    marketingFeatures: marketingFeaturesDict.en,
    marketingPages: marketingPagesDict.en,
    auth: authDict.en,
    dashboard: dashboardDict.en,
    projects: projectsDict.en,
    tasks: tasksDict.en,
    calendar: calendarDict.en,
    notes: notesDict.en,
    team: teamDict.en,
    settings: settingsDict.en,
    inbox: inboxDict.en,
    meetings: meetingsDict.en,
    appLayout: appLayoutDict.en,
    landing: landingDict.en,
    tour: tourDict.en,
    apiDocs: apiDocsDict.en,
  },
};

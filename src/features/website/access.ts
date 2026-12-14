// Who may do what in Marketing → Manage Website. The API enforces the same keys (WebsiteController, script 42).

/** With VITE_WEBSITE_MOCK=true the section runs on example data in the browser, for reviewing screens without the API. */
export const WEBSITE_MOCK = import.meta.env.VITE_WEBSITE_MOCK === 'true';

/** See coverage, page text, places, the fix list and check pages. */
export const WEBSITE_VIEW = 'website.view';
/** Draft page text. */
export const WEBSITE_EDIT = 'website.edit';
/** Put page text live; add or switch off places. */
export const WEBSITE_PUBLISH = 'website.publish';

export interface WebsiteCan { view: boolean; edit: boolean; publish: boolean }

export const websiteCan = (perms: string[]): WebsiteCan => {
  const has = (p: string) => WEBSITE_MOCK || perms.includes(p);
  return { view: has(WEBSITE_VIEW), edit: has(WEBSITE_EDIT), publish: has(WEBSITE_PUBLISH) };
};

export const canViewWebsite = (perms: string[]): boolean => WEBSITE_MOCK || perms.includes(WEBSITE_VIEW);

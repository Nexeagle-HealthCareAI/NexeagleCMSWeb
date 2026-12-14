// Who may do what in Marketing → Business profile. The API enforces the same keys (ProfilesController, script 44).

/** With VITE_PROFILES_MOCK=true the page runs on example data in the browser, for reviewing screens without the API. */
export const PROFILES_MOCK = import.meta.env.VITE_PROFILES_MOCK === 'true';

export const PROFILES_VIEW = 'profiles.view';
export const PROFILES_EDIT = 'profiles.edit';

export const canViewProfiles = (perms: string[]): boolean => PROFILES_MOCK || perms.includes(PROFILES_VIEW);

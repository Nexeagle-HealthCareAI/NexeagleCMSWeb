// Who may do what in Marketing → Brand Studio. The API enforces the same keys (BrandStudioController, script 46).

/** With VITE_BRAND_MOCK=true the page runs on example data in the browser, for reviewing screens without the API. */
export const BRAND_MOCK = import.meta.env.VITE_BRAND_MOCK === 'true';

export const BRAND_VIEW = 'brand.view';
export const BRAND_WRITE = 'brand.write';
export const BRAND_APPROVE = 'brand.approve';
export const BRAND_HEALTH = 'brand.health';

export const canViewStudio = (perms: string[]): boolean => BRAND_MOCK || perms.includes(BRAND_VIEW);

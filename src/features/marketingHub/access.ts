import { canViewProfiles } from '../profiles/access';
import { canViewWebsite } from '../website/access';
import { canViewWhatsApp } from '../whatsapp/access';
import { canViewSocial } from '../social/access';
import { canViewGoogle } from '../google/access';
import { canViewStudio } from '../studio/access';

/** Anyone who can open at least one Marketing section may open the Marketing home. */
export const canOpenMarketing = (perms: string[]): boolean =>
  canViewWebsite(perms) || canViewProfiles(perms) || canViewWhatsApp(perms) || canViewSocial(perms) || canViewStudio(perms) || canViewGoogle(perms);

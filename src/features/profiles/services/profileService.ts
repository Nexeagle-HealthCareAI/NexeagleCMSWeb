import { api } from '../../../services/api';
import { PROFILES_MOCK } from '../access';
import type { Brand, BrandFacts, BrandProfile, GbpLocation, ProfileChannel, ProfilePreview, ProfilesOverview } from '../types';
import { mockProfiles } from './mockProfiles';

// Business profile calls (CMS API: ProfilesController, /api/v1/profiles). Every answer is { success, data, message }.
const d = <T,>(r: { data: { data: T } }) => r.data.data;
const P = '/profiles';
const ch = (channel: string, ref: string) => `${P}/channels/${encodeURIComponent(channel)}/${encodeURIComponent(ref)}`;

const real = {
  overview: async () => d<ProfilesOverview>(await api.get(P)),
  save: async (brand: Brand, facts: BrandFacts) => d<BrandProfile>(await api.put(`${P}/${brand}`, facts)),
  link: async (channel: string, ref: string, brand: Brand) => d<ProfileChannel>(await api.put(`${ch(channel, ref)}/brand`, { brand })),
  preview: async (channel: string, ref: string) => d<ProfilePreview>(await api.get(`${ch(channel, ref)}/preview`)),
  apply: async (channel: string, ref: string) => d<ProfilePreview>(await api.post(`${ch(channel, ref)}/apply`)),
  googleLocations: async (accountId: string) => d<GbpLocation[]>(await api.get(`${P}/google/${encodeURIComponent(accountId)}/locations`)),
  chooseGoogleLocation: async (accountId: string, l: GbpLocation) => d<ProfileChannel>(await api.put(`${P}/google/${encodeURIComponent(accountId)}/location`, l)),
};

export type ProfileService = typeof real;

export const profileService: ProfileService = PROFILES_MOCK ? mockProfiles : real;

/** The API's message, or a plain fallback. */
export const profileError = (e: unknown): string => {
  const r = (e as { response?: { data?: { message?: string } } })?.response?.data?.message;
  return r || (e instanceof Error ? e.message : 'Something went wrong. Try again.');
};

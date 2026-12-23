import { api } from '../../../services/api';

// CMS API: SiteContentController, /api/v1/website/content (nexeagle.com, script 57).
export interface SiteNumbers { items: { value: string; label: string }[]; liveSitesFromCustomers: boolean }
export interface SiteCustomer { id: string; name: string; place: string | null; state: string | null; type: string; url: string | null; logo: string | null; initials: string; shown: boolean }
export interface SiteCustomers { items: SiteCustomer[] }
export interface SiteContact { phone: string; whatsapp: string; email: string; office: string; linkedin: string | null }
export interface SiteFaqs { items: { q: string; a: string }[] }
export interface SiteNotice { on: boolean; text: string; linkText: string | null; link: string | null }
export type SectionKey = 'numbers' | 'customers' | 'contact' | 'faqs' | 'notice';
export interface SectionValue { numbers: SiteNumbers; customers: SiteCustomers; contact: SiteContact; faqs: SiteFaqs; notice: SiteNotice }

export interface SiteSection<K extends SectionKey = SectionKey> {
  key: K; name: string; where: string; draft: SectionValue[K]; published: SectionValue[K]; changed: boolean; fromSiteCode: boolean;
  draftByName: string | null; draftAt: string | null; publishedByName: string | null; publishedAt: string | null;
}
export interface SiteContent { site: string; sections: SiteSection[] }

const C = '/website/content';
const params = { site: 'nexeagle' };

export const siteContentService = {
  get: async () => (await api.get(C, { params })).data.data as SiteContent,
  save: async <K extends SectionKey>(key: K, value: SectionValue[K]) => {
    const r = await api.put(`${C}/${key}`, value, { params });
    return { data: r.data.data as SiteSection<K>, message: r.data.message as string };
  },
  discard: async (key: SectionKey) => {
    const r = await api.post(`${C}/${key}/discard`, undefined, { params });
    return { data: r.data.data as SiteSection, message: r.data.message as string };
  },
  publish: async (keys?: SectionKey[]) => {
    const r = await api.post(`${C}/publish`, { keys }, { params });
    return { data: r.data.data as SiteContent, message: r.data.message as string };
  },
};

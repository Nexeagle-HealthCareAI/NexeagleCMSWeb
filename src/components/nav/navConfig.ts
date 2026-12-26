import type { LucideIcon } from 'lucide-react';
import {
    Home, Building2, ScanLine, Stethoscope, LayoutDashboard, Sun, UserPlus, CreditCard, Tag, KeyRound, Calculator,
    BarChart3, TrendingUp, MessageSquare, History, BookOpen, Siren, Bot, Route, FlaskConical, UploadCloud, Moon, Users, UserCircle, ListChecks, MessageCircle, Share2, LineChart, Search, Globe, Megaphone, BadgeCheck, PenSquare,
  MapPin,
    Table2, Activity, CalendarDays, Target, Film, Filter } from 'lucide-react';
import { canUseHealthWiki } from '../../features/healthWiki/access';
import { canViewWork } from '../../features/work/access';
import { canViewWhatsApp } from '../../features/whatsapp/access';
import { canViewSocial } from '../../features/social/access';
import { canViewGoogle } from '../../features/google/access';
import { canViewKeywords } from '../../features/keywords/access';
import { canViewWebsite } from '../../features/website/access';
import { canViewProfiles } from '../../features/profiles/access';
import { canViewStudio } from '../../features/studio/access';
import { canOpenMarketing } from '../../features/marketingHub/access';
import { canViewBotHealth } from '../../features/botObservability/access';

/**
 * The CMS menu, grouped by job. One list drives the side menu, the phone menu
 * sheet and the Ctrl K search, so a page is added in exactly one place.
 *
 * Partners, Leads & CRM, the old Social posts page and Referral codes were taken out of the CMS in
 * November 2026: no menu item, and /partners, /leads and /referral-codes go to Today (see App.tsx). /social is now the Facebook and
 * Instagram section (Marketing → Social); /google is Google Analytics, Ads and lead forms (Marketing → Google).
 *
 * `allowed` mirrors the route gates in App.tsx (RequirePermission) — the menu
 * only hides what the route would refuse anyway.
 */
export type BadgeKey = 'today' | 'approvals' | 'chat' | 'ddwork' | 'whatsapp' | 'social' | 'google';

export interface NavItem {
    key: string;
    label: string;
    /** Shorter label for the collapsed menu tooltip and the phone tab bar. */
    short?: string;
    to: string;
    icon: LucideIcon;
    /** Extra words the search box should match ("subscription", "payments"). */
    keywords?: string;
    allowed: (perms: string[]) => boolean;
    badge?: BadgeKey;
    /** Paths that also count as "this page" (old URLs, detail pages). */
    alsoActive?: string[];
    /** Active only on its own path, not on paths below it (Partner doctors at /doctors, with the Doctor Dekho pages under it). */
    exact?: boolean;
    /** Found by the Ctrl K search but not listed in the menu (My profile opens from the name at the foot of the menu). */
    searchOnly?: boolean;
}

export interface NavGroup {
    key: string;
    label: string;
    items: NavItem[];
}

const has = (p: string) => (perms: string[]) => perms.includes(p);
const anyone = () => true;

export const NAV_GROUPS: NavGroup[] = [
    // Groups follow the job being done, in the order they are used most. The keys 'customers',
    // 'money' and 'support' are also used by the phone tab bar (Layout) and CustomerTabs.
    {
        // Where the day starts: no heading, always in view.
        key: 'today', label: '', items: [
            { key: 'today', label: 'Today', to: '/', icon: Home, allowed: anyone, badge: 'today', keywords: 'home dashboard overview' },
            { key: 'work', label: 'Daily Work Board', short: 'Work', to: '/work', icon: ListChecks, allowed: canViewWork, keywords: 'team tasks epics stories bugs sprint backlog jira agile docs documents chat activity' },
        ],
    },
    {
        // Doctor Dekho, the patient site, has its own section: it is not a 1HMS or 1Rad customer list. Its pages carry the
        // Doctor Dekho's own group: the only way around it (its pages carry no tab bar of their own).
        key: 'doctordekho', label: 'Doctor Dekho', items: [
            { key: 'dd-overview', label: 'Overview', to: '/doctor-dekho', icon: LayoutDashboard, allowed: has('unclaimed.view'), keywords: 'doctor dekho overview numbers requests visits funnel coverage specialty town clinics ready 1hms' },
            { key: 'dd-work', label: 'Work today', short: 'Work today', to: '/doctors/today', icon: Sun, allowed: has('unclaimed.view'), badge: 'ddwork', keywords: 'doctor dekho requests help calls follow-ups claims rechecks queue', alsoActive: ['/doctors/requests', '/doctors/help-calls', '/doctors/follow-ups', '/doctors/claims'] },
            { key: 'dd-doctors', label: 'Doctors', to: '/doctors/unclaimed', icon: Stethoscope, allowed: has('unclaimed.view'), keywords: 'doctor dekho unclaimed doctors listing profiles recheck', alsoActive: ['/doctors/unclaimed/'] },
            { key: 'dd-google', label: 'Found on Google', short: 'On Google', to: '/doctors/google', icon: MapPin, allowed: has('website.view'), keywords: 'doctor dekho google maps call list find doctors clinics hospitals purnia kishanganj katihar onboard' },
            { key: 'dd-records', label: 'Doctor records', short: 'Records', to: '/doctors/records', icon: Table2, allowed: has('website.view'), keywords: 'doctor dekho doctor records sheet excel spreadsheet hospitals clinics degree speciality address contact phone pin all doctors list import download' },
            { key: 'dd-add', label: 'Add a doctor', short: 'Add', to: '/doctors/add', icon: UserPlus, allowed: has('unclaimed.edit'), keywords: 'doctor dekho quick add photo signboard excel import' },
            { key: 'dd-partners', label: 'Doctors on 1HMS', short: '1HMS doctors', to: '/doctors', icon: Stethoscope, allowed: anyone, exact: true, keywords: 'doctor dekho listing featured discount delist 1hms doctors' },
            { key: 'insights', label: 'Site insights', short: 'Insights', to: '/insights', icon: BarChart3, allowed: anyone, keywords: 'doctor dekho patient app site visits logins funnel searches appointments analytics' },
        ],
    },
    {
        // 1HMS hospitals and 1Rad centres. Every item here is also a tab on top of the customer pages (CustomerTabs).
        key: 'customers', label: 'Customers', items: [
            { key: 'hospitals', label: 'Hospitals · 1HMS', short: 'Hospitals', to: '/onboarded-hospitals', icon: Building2, allowed: has('onboarded-hospitals.view'), keywords: 'onboarded hospitals easyhms customers', alsoActive: ['/hospital/'] },
            { key: 'centres', label: 'Diagnostic centres · 1Rad', short: 'Centres', to: '/rad-centers', icon: ScanLine, allowed: has('dashboard.view'), keywords: '1rad radiology centers centres' },
        ],
    },
    {
        key: 'money', label: 'Billing', items: [
            { key: 'approvals', label: 'Payment approvals', short: 'Approvals', to: '/approvals', icon: CreditCard, allowed: has('subscriptions.view'), badge: 'approvals', keywords: 'subscription payments verify approve money', alsoActive: ['/subscriptions'] },
            { key: 'plans', label: 'Plans & prices', short: 'Plans', to: '/plans', icon: Tag, allowed: has('subscriptions.view'), keywords: 'subscription plans pricing manage plans' },
            { key: 'plan-calculator', label: 'Plan calculator', to: '/plan-calculator', icon: Calculator, allowed: has('subscriptions.manage'), keywords: 'subscription capacity modules custom pricing tiers' },
        ],
    },
    {
        // Marketing (Dec 2026): a home page, then the five sections — Manage Website (Doctor Dekho and nexeagle.com search, with
        // Keywords and the Health Wiki), WhatsApp (the CMS's own marketing number), Facebook & Instagram, Brand Studio and Google.
        key: 'marketing', label: 'Marketing', items: [
            { key: 'marketing-home', label: 'Marketing home', short: 'Marketing', to: '/marketing', icon: Megaphone, allowed: canOpenMarketing, exact: true, keywords: 'marketing hub overview today seo leads' },
            { key: 'profile', label: 'Business profile', short: 'Profile', to: '/marketing/profile', icon: BadgeCheck, allowed: canViewProfiles, keywords: 'business profile google business profile gbp my business facebook page instagram bio whatsapp profile hours timings address phone about description' },
            { key: 'website', label: 'Manage Website', short: 'Website', to: '/website', icon: Globe, allowed: canViewWebsite, keywords: 'website doctor dekho nexeagle seo hyperlocal local town purnia kishanganj araria katihar pages page text title description coverage places sitemap check' },
            { key: 'keywords', label: 'Keywords', to: '/keywords', icon: Search, allowed: canViewKeywords, keywords: 'keywords seo search terms search console keyword planner topics content plan blog articles hindi hinglish bengali ranking position' },
            { key: 'wiki', label: 'Health Wiki', to: '/health-wiki', icon: BookOpen, allowed: canUseHealthWiki, keywords: 'articles topics contributors blog' },
            { key: 'leads', label: 'Leads', to: '/marketing/leads', icon: Filter, allowed: has('marketing.view'), keywords: 'leads funnel pipeline crm hospitals doctors enquiry talking demo booked demo done onboarding live paying lost channels spend cost per demo board kanban follow up owner' },
            { key: 'whatsapp', label: 'WhatsApp', to: '/whatsapp', icon: MessageCircle, allowed: canViewWhatsApp, badge: 'whatsapp', keywords: 'whatsapp marketing broadcast templates inbox chats messages contacts opt-in campaign billing spend profile enquiries leads auto-replies' },
            { key: 'social', label: 'Facebook & Instagram', short: 'Social', to: '/social', icon: Share2, allowed: canViewSocial, badge: 'social', keywords: 'facebook instagram meta page posts reels stories schedule calendar comments messenger dm inbox lead ads cost per lead social enquiries auto-replies' },
            { key: 'content', label: 'Content Planner', short: 'Content', to: '/marketing/content', icon: CalendarDays, allowed: canViewKeywords, keywords: 'content planner calendar playbook week schedule pillars series linkedin youtube instagram reels shorts substack quora reddit posts slots rhythm' },
            { key: 'videos', label: 'Videos', to: '/marketing/videos', icon: Film, allowed: canViewKeywords, keywords: 'videos video editing recording upload cut captions subtitles reels shorts youtube render transcript whisper hindi approve' },
            { key: 'drive', label: '1,000-doctor drive', short: 'Drive', to: '/marketing/drive', icon: Target, allowed: canViewKeywords, keywords: 'doctor drive 1000 doctors join counter signups sign-ups links campaign utm whatsapp join leads demo live onboarding states platforms' },
            { key: 'studio', label: 'Brand Studio', short: 'Studio', to: '/marketing/studio', icon: PenSquare, allowed: canViewStudio, keywords: 'brand studio questions answers content reddit quora linkedin substack youtube script google ads headlines business profile post facebook instagram caption approve review' },
            { key: 'google', label: 'Google', to: '/google', icon: LineChart, allowed: canViewGoogle, badge: 'google', keywords: 'google reviews business profile reply indexing index search console sitemap negative keywords analytics ga4 ads adwords search console seo visitors visits traffic pages campaigns keywords lead forms cost per lead conversions tag' },
        ],
    },
    {
        key: 'support', label: 'Support', items: [
            { key: 'chat', label: 'Live chat', short: 'Chat', to: '/support', icon: MessageSquare, allowed: has('live-support.view'), badge: 'chat', keywords: 'live support help' },
            { key: 'history', label: 'Chat history', short: 'History', to: '/support/history', icon: History, allowed: has('live-support.view'), keywords: 'support transcripts' },
        ],
    },
    {
        key: 'reports', label: 'Reports', items: [
            { key: 'growth', label: 'Platform growth', short: 'Growth', to: '/growth', icon: TrendingUp, allowed: has('dashboard.view'), keywords: 'dashboard charts hospitals doctors patients users onboarded totals analytics' },
            { key: 'demo', label: 'Demo logins', short: 'Demo logins', to: '/demo-logins', icon: KeyRound, allowed: has('marketing.view'), keywords: 'qr demo logins' },
        ],
    },
    {
        key: 'content', label: 'Content', items: [
            { key: 'emergency', label: 'Emergency places', short: 'Emergency', to: '/emergency', icon: Siren, allowed: has('emergency.manage'), keywords: 'ambulance emergency takeover' },
        ],
    },
    {
        key: 'ai', label: 'AI agents', items: [
            { key: 'vita', label: 'Vita · 1HMS assistant', short: 'Vita', to: '/vita-agents', icon: Bot, allowed: has('dashboard.view'), keywords: 'vita agents assistant conversations knowledge jev' },
            { key: 'router', label: 'Symptom router', short: 'Router', to: '/symptom-router', icon: Route, allowed: anyone, keywords: 'nlp router agents models decisions' },
            { key: 'test', label: 'Test agent', to: '/vita', icon: FlaskConical, allowed: has('vita.view'), keywords: 'vita test agent runs cases coverage' },
            { key: 'bot-health', label: 'Bot health', short: 'Bot health', to: '/bot-health', icon: Activity, allowed: canViewBotHealth, keywords: 'whatsapp bot llm calls latency p95 fallback errors groq sarvam gateway observability monitoring speed' },
        ],
    },
    {
        key: 'admin', label: 'Admin', items: [
            { key: 'users', label: 'Users & access', short: 'Users', to: '/users', icon: Users, allowed: has('user-management.view'), keywords: 'roles permissions staff' },
            { key: 'migration', label: 'Data migration', short: 'Migration', to: '/data-migration', icon: UploadCloud, allowed: has('data-migration.manage'), keywords: 'import upload excel' },
            { key: 'freetier', label: 'Free tier & night jobs', short: 'Free tier', to: '/free-tier', icon: Moon, allowed: has('onboarded-hospitals.view'), keywords: 'operations limits night jobs' },
            { key: 'profile', label: 'My profile', short: 'Profile', to: '/profile', icon: UserCircle, allowed: anyone, searchOnly: true, alsoActive: ['/settings'], keywords: 'settings account photo picture phone password' },
        ],
    },
];

/**
 * Groups that start folded in the side menu, to keep it to one screen. A group is always open
 * while one of its pages is on screen, and people can fold or unfold any group themselves.
 */
export const FOLDED_BY_DEFAULT = ['reports', 'content', 'ai', 'admin'];
/** With this few pages in someone's menu there is nothing to fold. */
export const FOLDING_STARTS_AT = 9;

const allowedGroups = (perms: string[]): NavGroup[] =>
    NAV_GROUPS
        .map(g => ({ ...g, items: g.items.filter(i => i.allowed(perms)) }))
        .filter(g => g.items.length > 0);

/** The menu: groups with the pages this person may open (search-only pages left out). */
export const visibleGroups = (perms: string[]): NavGroup[] =>
    allowedGroups(perms)
        .map(g => ({ ...g, items: g.items.filter(i => !i.searchOnly) }))
        .filter(g => g.items.length > 0);

/** Every page this person may open, for the search. */
export const allItems = (perms: string[]): NavItem[] => allowedGroups(perms).flatMap(g => g.items.map(i => ({ ...i })));

/** Is this menu item the page we are on? Today matches only "/". */
export const isItemActive = (item: NavItem, pathname: string): boolean => {
    if (item.to === '/') return pathname === '/';
    if (pathname === item.to) return true;
    if (!item.exact && item.to !== '/support' && pathname.startsWith(item.to + '/')) return true;
    return (item.alsoActive || []).some(p => pathname === p || pathname.startsWith(p));
};

/** Which group a path belongs to (for the phone tab bar). */
export const groupOfPath = (pathname: string, perms: string[]): string | null => {
    for (const g of visibleGroups(perms)) if (g.items.some(i => isItemActive(i, pathname))) return g.key;
    return null;
};

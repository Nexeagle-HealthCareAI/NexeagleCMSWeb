import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BadgeCheck, Globe, LineChart, Megaphone, MessageCircle, PenSquare, Share2 } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore';
import '../healthWiki/healthWiki.css';
import '../whatsapp/whatsapp.css';
import '../website/website.css';
import './marketingHub.css';
import { canViewWebsite } from '../website/access';
import { canViewWhatsApp } from '../whatsapp/access';
import { canViewSocial } from '../social/access';
import { canViewGoogle } from '../google/access';
import { websiteService } from '../website/services/websiteService';
import type { WebsiteToday } from '../website/types';
import { waService } from '../whatsapp/services/waService';
import { canViewProfiles } from '../profiles/access';
import type { WaEnquiryCounts } from '../whatsapp/types';
import { short } from '../keywords/keywordUtils';
import { canViewStudio } from '../studio/access';
import { useCountsStore } from '../../store/useCountsStore';

// Marketing: one place for NexEagle's marketing. Five sections: Manage Website (Doctor Dekho and nexeagle.com search),
// WhatsApp, Facebook & Instagram, Brand Studio and Google. Each opens its own page; this one shows where to start today.
// Plan: project doc claude/cms-marketing-tab-plan.md.

interface Section { key: string; title: string; to?: string; icon: LucideIcon; text: string; allowed: boolean; soon?: boolean }

export default function MarketingHome() {
  const perms = useAuthStore(s => s.permissions) || [];
  const reviewsWaiting = useCountsStore(s => s.googleReviews);
  const [web, setWeb] = useState<WebsiteToday | null>(null);
  const website = canViewWebsite(perms);
  const whatsapp = canViewWhatsApp(perms);
  const [wa, setWa] = useState<WaEnquiryCounts | null>(null);

  useEffect(() => {
    if (!whatsapp) return;
    let live = true;
    waService.enquiryCounts().then(c => { if (live) setWa(c); }).catch(() => { /* the card still links to the section */ });
    return () => { live = false; };
  }, [whatsapp]);

  useEffect(() => {
    if (!website) return;
    let live = true;
    websiteService.today('doctordekho').then(t => { if (live) setWeb(t); }).catch(() => { /* the card still links to the section */ });
    return () => { live = false; };
  }, [website]);

  const sections: Section[] = [
    { key: 'profile', title: 'Business profile', to: '/marketing/profile', icon: BadgeCheck, allowed: canViewProfiles(perms),
      text: 'Name, hours, address and links written once, then sent to WhatsApp, Google and Facebook with one tap each.' },
    { key: 'website', title: 'Manage Website', to: '/website', icon: Globe, allowed: website,
      text: web ? `${short(web.impressions)} showings in Google (28 days) · ${web.tasks.length} things to do today${web.draftsWaiting ? ` · ${web.draftsWaiting} page text waiting` : ''}`
        : 'Hyperlocal search for Doctor Dekho and nexeagle.com: towns, pages, page text, Keywords and the Health Wiki.' },
    { key: 'whatsapp', title: 'WhatsApp', to: wa && wa.needsPerson > 0 ? '/whatsapp/enquiries' : '/whatsapp', icon: MessageCircle, allowed: whatsapp,
      text: wa ? `${wa.needsPerson} waiting for a person${wa.urgent ? ` (${wa.urgent} urgent)` : ''} · ${wa.new} new enquiries · ${wa.converted} converted this month`
        : 'Enquiries, auto-replies, broadcasts, templates, contacts and billing.' },
    { key: 'social', title: 'Facebook & Instagram', to: '/social', icon: Share2, allowed: canViewSocial(perms), text: 'Posts, the calendar, comments and messages, lead forms and ads.' },
    { key: 'brand', title: 'Brand Studio', to: '/marketing/studio', icon: PenSquare, allowed: canViewStudio(perms), text: 'One answer to what people search and ask, approved once, then written for Facebook, Instagram, Google Business Profile, Reddit, Quora, LinkedIn, Substack, YouTube and Google Ads.' },
    { key: 'google', title: 'Google', to: '/google', icon: LineChart, allowed: canViewGoogle(perms),
      text: reviewsWaiting > 0 ? `${reviewsWaiting} Google ${reviewsWaiting === 1 ? 'review waits' : 'reviews wait'} for a reply · indexing, Ads suggestions, Analytics and lead forms`
        : 'Business Profile reviews, indexing, Ads suggestions, Analytics and Google lead forms.' },
  ];

  return (
    <div className="hw-page wa-page mh-page">
      <div className="hw-top">
        <div>
          <h1 className="hw-h1"><Megaphone size={24} /> Marketing</h1>
          <p className="hw-sub">Everything to bring patients to Doctor Dekho and hospitals to NexEagle, in one place, built on what people search for.</p>
        </div>
      </div>

      <div className="mh-grid">
        {sections.filter(s => s.allowed).map(s => {
          const Icon = s.icon;
          const body = (
            <>
              <div className="wa-row kw-gap6"><Icon size={20} /><b className="mh-title">{s.title}</b>{s.soon && <span className="hw-tag">Next</span>}</div>
              <p className="wa-small mh-text">{s.text}</p>
            </>
          );
          return s.to
            ? <Link key={s.key} to={s.to} className="mh-card">{body}</Link>
            : <div key={s.key} className="mh-card mh-soon" aria-disabled="true">{body}</div>;
        })}
      </div>

      {web && web.tasks.length > 0 && (
        <section className="wa-chart-card mh-today">
          <div className="wa-row wa-between">
            <h3 className="wa-h3">Start here today · Doctor Dekho</h3>
            <Link to="/website" className="wa-small">All of today’s work</Link>
          </div>
          <ol className="ws-tasks">
            {web.tasks.slice(0, 4).map((t, i) => (
              <li key={`${t.kind}-${i}`} className={`ws-task ws-p${t.priority}`}>
                <div className="ws-task-main"><b>{t.title}</b><span className="hw-muted wa-small">{t.action}</span></div>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}

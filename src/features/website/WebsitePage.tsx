import { useState } from 'react';
import { Link, NavLink, Navigate, useParams } from 'react-router-dom';
import { BookOpen, Globe, Search } from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore';
import '../healthWiki/healthWiki.css';
import '../whatsapp/whatsapp.css';
import '../social/social.css';
import '../google/google.css';
import '../keywords/keywords.css';
import './website.css';
import { WEBSITE_MOCK, websiteCan } from './access';
import type { Site } from './types';
import TodayTab from './components/TodayTab';
import CoverageTab from './components/CoverageTab';
import PagesTab from './components/PagesTab';
import PlacesTab from './components/PlacesTab';
import CheckTab from './components/CheckTab';
import DoctorsTab from './components/DoctorsTab';
import RanksTab from './components/RanksTab';
import HealthTab from './components/HealthTab';
import AiSearchTab from './components/AiSearchTab';
import HindiNamesTab from './components/HindiNamesTab';
import ProgressTab from './components/ProgressTab';
import CareersTab from './careers/CareersTab';
import ApplicationsTab from './careers/ApplicationsTab';
import SiteContentTab from './content/SiteContentTab';
import DeploysTab from './deploys/DeploysTab';
import ChangesTab from './changes/ChangesTab';
import LogTab from './log/LogTab';
import FactsTab from './facts/FactsTab';
import { CAREERS_APPLICATIONS } from './careers/careersService';

// Marketing → Manage Website: everything for Doctor Dekho and nexeagle.com search in one place. Today's work, how each
// town and market is covered, the text of each page (drafted by the team or Claude, applied by a person), the places
// served, each doctor's page and the links to it, and a page check. Keywords and the Health Wiki stay where they are, one click away.
// Plan: project doc claude/cms-marketing-tab-plan.md.

export const WEBSITE_TABS = [
  { id: 'today', label: 'Today' },
  { id: 'progress', label: 'Progress' },
  { id: 'coverage', label: 'Towns' },
  { id: 'ranks', label: 'Ranks' },
  { id: 'pages', label: 'Pages' },
  { id: 'doctors', label: 'Doctors' },
  { id: 'health', label: 'Health' },
  { id: 'deploys', label: 'Deploys' },
  { id: 'changes', label: 'Changes' },
  { id: 'log', label: 'Log' },
  { id: 'facts', label: 'Facts' },
  { id: 'ai', label: 'AI search' },
  { id: 'hindi', label: 'Hindi names' },
  { id: 'places', label: 'Places' },
  { id: 'check', label: 'Check' },
  { id: 'careers', label: 'Careers' },
  { id: 'applications', label: 'Applications' },
  { id: 'content', label: 'Site content' },
] as const;
/** Tabs that belong to nexeagle.com only (careers, script 56; site content, script 57). */
const NEXEAGLE_ONLY: readonly string[] = ['careers', 'applications', 'content'];
type TabId = (typeof WEBSITE_TABS)[number]['id'];

const KEY = 'cms.website.site';
const remembered = (): Site => { try { return localStorage.getItem(KEY) === 'nexeagle' ? 'nexeagle' : 'doctordekho'; } catch { return 'doctordekho'; } };

export default function WebsitePage() {
  const { tab } = useParams<{ tab?: string }>();
  const perms = useAuthStore(s => s.permissions) || [];
  const can = websiteCan(perms);
  const canApplications = perms.includes(CAREERS_APPLICATIONS);
  const [site, setSite] = useState<Site>(remembered());
  const pick = (s: Site) => { setSite(s); try { localStorage.setItem(KEY, s); } catch { /* private window */ } };

  if (tab && !WEBSITE_TABS.some(t => t.id === tab)) return <Navigate to="/website" replace />;
  const current: TabId = (tab as TabId) || 'today';
  const shown = WEBSITE_TABS.filter(t => (site === 'nexeagle' || !NEXEAGLE_ONLY.includes(t.id)) && (t.id !== 'applications' || canApplications));
  // A link from an email (website/applications?id=…) opens nexeagle.com whichever site was last chosen.
  if (NEXEAGLE_ONLY.includes(current) && site !== 'nexeagle') { pick('nexeagle'); return null; }

  return (
    <div className="hw-page wa-page sc-page gg-page kw-page ws-page">
      <div className="hw-top">
        <div>
          <h1 className="hw-h1"><Globe size={24} /> Manage Website</h1>
          <p className="hw-sub ws-sub">
            Be found first in every town you serve.
            {WEBSITE_MOCK && <span className="hw-tag">Example data</span>}
          </p>
        </div>
        <div className="wa-row kw-gap6 gg-wrap">
          <div className="sc-seg" role="group" aria-label="Website">
            {(['doctordekho', 'nexeagle'] as Site[]).map(s => (
              <button key={s} type="button" className={site === s ? 'on' : ''} aria-pressed={site === s} onClick={() => pick(s)}>{s === 'doctordekho' ? 'Doctor Dekho' : 'nexeagle.com'}</button>
            ))}
          </div>
          <Link className="hw-btn ws-hdr-link" to="/keywords"><Search size={14} /> Keywords</Link>
          <Link className="hw-btn ws-hdr-link" to="/health-wiki"><BookOpen size={14} /> Health Wiki</Link>
        </div>
      </div>

      <div className="hw-panel">
        <nav className="hw-tabs" aria-label="Manage Website">
          {shown.map(t => (
            <NavLink key={t.id} to={t.id === 'today' ? '/website' : `/website/${t.id}`} end className={() => `hw-tab${current === t.id ? ' on' : ''}`}>{t.label}</NavLink>
          ))}
        </nav>
        <div className="wa-body">
          {current === 'today' && <TodayTab key={site} site={site} can={can} />}
          {current === 'progress' && <ProgressTab key={site} site={site} can={can} />}
          {current === 'coverage' && <CoverageTab key={site} site={site} can={can} />}
          {current === 'pages' && <PagesTab key={site} site={site} can={can} />}
          {current === 'doctors' && <DoctorsTab key={site} site={site} can={can} />}
          {current === 'ranks' && <RanksTab key={site} site={site} can={can} />}
          {current === 'health' && <HealthTab key={site} site={site} can={can} />}
          {current === 'deploys' && <DeploysTab key={site} site={site} />}
          {current === 'changes' && <ChangesTab key={site} site={site} />}
          {current === 'log' && <LogTab key={site} site={site} />}
          {current === 'facts' && <FactsTab key={site} site={site} />}
          {current === 'ai' && <AiSearchTab key={site} site={site} can={can} />}
          {current === 'hindi' && <HindiNamesTab key={site} site={site} can={can} />}
          {current === 'places' && <PlacesTab key={site} site={site} can={can} />}
          {current === 'check' && <CheckTab />}
          {current === 'careers' && <CareersTab can={can} />}
          {current === 'content' && <SiteContentTab can={can} />}
          {current === 'applications' && (canApplications ? <ApplicationsTab />
            : <p className="hw-muted wa-pad">Applications hold people's contact details and résumés, so they need the careers.applications permission. Ask an administrator.</p>)}
        </div>
      </div>
    </div>
  );
}

import React, { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { useAuthStore } from '../../store/useAuthStore';
import FindAnything from './FindAnything';
import { PERM, unclaimedService, type Summary } from './unclaimedService';
import './unclaimed.css';

// The top of every Doctor Dekho page in the CMS: the Doctor Dekho mark (its own section, apart from the 1HMS and 1Rad customer
// lists), its tabs, and Find anything (Ctrl K). The number on Work today is work waiting; red when something is late. Without the
// unclaimed permissions only Doctors on 1HMS and Site insights show.
const DoctorDekhoTabs: React.FC = () => {
  const permissions = useAuthStore((s) => s.permissions) || [];
  const canView = permissions.includes(PERM.view);
  const canAdd = permissions.includes(PERM.edit);
  const [summary, setSummary] = useState<Summary | null>(null);

  useEffect(() => {
    if (!canView) return;
    let live = true;
    unclaimedService.summary().then((s) => { if (live) setSummary(s); }).catch(() => undefined);
    return () => { live = false; };
  }, [canView]);

  const f = summary?.followUps;
  const work = summary ? summary.openRequests + summary.openHelpCalls + (f ? f.waiting + f.noShow + f.feedback : 0) + (summary.claimsToCheck ?? 0) + summary.flagged : undefined;
  const tabs: { to: string; label: string; badge?: number; urgent?: boolean; show: boolean; also?: string[] }[] = [
    { to: '/doctor-dekho', label: 'Overview', show: canView },
    { to: '/doctors/today', label: 'Work today', badge: work, urgent: (summary?.overdueRequests ?? 0) > 0 || (summary?.openHelpCalls ?? 0) > 0, show: canView,
      also: ['/doctors/requests', '/doctors/help-calls', '/doctors/follow-ups', '/doctors/claims'] },
    { to: '/doctors/unclaimed', label: 'Doctors', badge: summary ? summary.published + summary.drafts : undefined, show: canView },
    { to: '/doctors/add', label: 'Add a doctor', show: canAdd },
    { to: '/doctors', label: 'Doctors on 1HMS', show: true },
    { to: '/insights', label: 'Site insights', show: true },
  ];
  const path = typeof window !== 'undefined' ? window.location.pathname : '';

  return (
    <div className="ddx-head">
      <div className="ddx-brand">
        <span className="ddx-mark" aria-hidden="true">DD</span>
        <span className="ddx-name">Doctor Dekho</span>
        <span className="ddx-sub">the patient site</span>
        {canView && <FindAnything />}
      </div>
      <nav className="ddx-tabs" aria-label="Doctor Dekho">
        {tabs.filter((t) => t.show).map((t) => (
          <NavLink key={t.to} to={t.to} end
            className={({ isActive }) => `ddx-tab ${isActive || t.also?.some((p) => path.startsWith(p)) ? 'is-on' : ''}`}>
            {t.label}
            {t.badge !== undefined && t.badge > 0 && <span className={`ud-badge ${t.urgent ? 'urgent' : ''}`}>{t.badge}</span>}
          </NavLink>
        ))}
      </nav>
    </div>
  );
};

export default DoctorDekhoTabs;

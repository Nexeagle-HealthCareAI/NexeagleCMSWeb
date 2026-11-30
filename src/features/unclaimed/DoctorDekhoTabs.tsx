import React, { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { useAuthStore } from '../../store/useAuthStore';
import FindAnything from './FindAnything';
import { PERM, unclaimedService, type Summary } from './unclaimedService';

// The second row of tabs under Customers → Doctors: three places for the unclaimed side (Today's work, the doctors, adding one),
// partner doctors (on 1HMS), and Find anything (Ctrl K). The number on Today is work waiting; red when something is late.
const DoctorDekhoTabs: React.FC = () => {
  const permissions = useAuthStore((s) => s.permissions) || [];
  const canView = permissions.includes(PERM.view);
  const [summary, setSummary] = useState<Summary | null>(null);

  useEffect(() => {
    if (!canView) return;
    let live = true;
    unclaimedService.summary().then((s) => { if (live) setSummary(s); }).catch(() => undefined);
    return () => { live = false; };
  }, [canView]);

  if (!canView) return null;
  const f = summary?.followUps;
  const work = summary ? summary.openRequests + summary.openHelpCalls + (f ? f.waiting + f.noShow + f.feedback : 0) + (summary.claimsToCheck ?? 0) + summary.flagged : undefined;
  const tabs: { to: string; label: string; badge?: number; urgent?: boolean }[] = [
    { to: '/doctors/today', label: 'Today', badge: work, urgent: (summary?.overdueRequests ?? 0) > 0 || (summary?.openHelpCalls ?? 0) > 0 },
    { to: '/doctors/unclaimed', label: 'Doctors', badge: summary ? summary.published + summary.drafts : undefined },
    { to: '/doctors/add', label: 'Add a doctor' },
    { to: '/doctors', label: 'Partner doctors' },
  ];
  return (
    <nav className="ne-tabsbar ud-tabs" aria-label="Doctor Dekho">
      {tabs.map((t) => (
        <NavLink key={t.to} to={t.to} end className={({ isActive }) => `ne-tabsbar-item ${isActive ? 'is-on' : ''}`}>
          {t.label}
          {t.badge !== undefined && t.badge > 0 && <span className={`ud-badge ${t.urgent ? 'urgent' : ''}`}>{t.badge}</span>}
        </NavLink>
      ))}
      <FindAnything />
    </nav>
  );
};

export default DoctorDekhoTabs;

import React, { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { useAuthStore } from '../../store/useAuthStore';
import { PERM, unclaimedService, type Summary } from './unclaimedService';

// The second row of tabs under Customers → Doctors: partner doctors (on 1HMS, instant booking) and the unclaimed side
// (listed by the team, appointment by request). Red numbers are work waiting: overdue requests, help calls, follow-ups.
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
  const followUps = f ? f.waiting + f.noShow + f.feedback : undefined;
  const tabs: { to: string; label: string; badge?: number; urgent?: boolean }[] = [
    { to: '/doctors', label: 'Partner doctors' },
    { to: '/doctors/unclaimed', label: 'Unclaimed doctors', badge: summary ? summary.published + summary.drafts : undefined },
    { to: '/doctors/requests', label: 'Requests', badge: summary?.openRequests, urgent: (summary?.overdueRequests ?? 0) > 0 },
    { to: '/doctors/help-calls', label: 'Help calls', badge: summary?.openHelpCalls, urgent: (summary?.openHelpCalls ?? 0) > 0 },
    { to: '/doctors/follow-ups', label: 'Follow-ups', badge: followUps, urgent: (followUps ?? 0) > 0 },
    { to: '/doctors/claims', label: 'Claims', badge: summary?.claimsToCheck, urgent: (summary?.claimsToCheck ?? 0) > 0 },
  ];
  return (
    <nav className="ne-tabsbar ud-tabs" aria-label="Doctor Dekho">
      {tabs.map((t) => (
        <NavLink key={t.to} to={t.to} end className={({ isActive }) => `ne-tabsbar-item ${isActive ? 'is-on' : ''}`}>
          {t.label}
          {t.badge !== undefined && t.badge > 0 && <span className={`ud-badge ${t.urgent ? 'urgent' : ''}`}>{t.badge}</span>}
        </NavLink>
      ))}
    </nav>
  );
};

export default DoctorDekhoTabs;

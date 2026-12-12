import type { HelpCallRow, RequestRow } from './unclaimedService';

export interface Hit { key: string; label: string; sub: string; to: string }

const digits = (s: string) => s.replace(/\D/g, '');

/** Requests and help calls matching a reference (DD-7K3Q, HC-31), a name, or the last digits of a mobile. */
export function matchWork(q: string, requests: RequestRow[], calls: HelpCallRow[]): Hit[] {
  const t = q.trim().toLowerCase();
  if (t.length < 2) return [];
  const d = digits(t);
  const hit = (ref: string, name: string, mobile: string) =>
    ref.toLowerCase().includes(t) || name.toLowerCase().includes(t) || (d.length >= 4 && digits(mobile).includes(d));
  return [
    ...requests.filter((r) => hit(r.reference, r.patient, r.mobile)).slice(0, 5)
      .map((r) => ({ key: `r-${r.id}`, label: `${r.reference} · ${r.patient}`, sub: `Request for ${r.doctorName}`, to: '/doctors/requests' })),
    ...calls.filter((c) => hit(c.reference, c.patient, c.mobile)).slice(0, 5)
      .map((c) => ({ key: `h-${c.id}`, label: `${c.reference} · ${c.patient}`, sub: `Help call, ${c.town ?? ''}`, to: '/doctors/help-calls' })),
  ];
}

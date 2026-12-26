// Number, money and time formats for the Leads pages (India).

export const n = (v: number | null | undefined) => (v ?? 0).toLocaleString('en-IN');
export const inr = (v: number | null | undefined) => (v == null ? '-' : '₹' + Number(v).toLocaleString('en-IN', { maximumFractionDigits: 0 }));
export const when = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }) : '';
export const ago = (iso?: string | null, now = Date.now()) => {
  if (!iso) return '';
  const m = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60000));
  if (m < 60) return `${m} min`;
  if (m < 60 * 24) return `${Math.round(m / 60)} h`;
  return `${Math.round(m / 1440)} d`;
};

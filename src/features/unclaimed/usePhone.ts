import { useEffect, useState } from 'react';

// The CMS switches to its phone layout (no side menu, a tab bar at the bottom) at 768 px; Doctor Dekho's screens follow the same line.
const PHONE = '(max-width: 768px)';

export function usePhone() {
  const [phone, setPhone] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.(PHONE).matches);
  useEffect(() => {
    const m = window.matchMedia?.(PHONE);
    if (!m) return;
    const on = () => setPhone(m.matches);
    m.addEventListener?.('change', on);
    return () => m.removeEventListener?.('change', on);
  }, []);
  return phone;
}

import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import './unclaimed.css';

// The small line above a Doctor Dekho page's title. Getting around is the side menu's job (Menu on a phone), so pages no longer
// carry their own tab bar; the pages reached from Work today (requests, help calls, follow-ups, claims) link back to it instead.
export default function DoctorDekhoEyebrow({ back }: { back?: boolean }) {
  return back
    ? <Link className="ddx-eyebrow" to="/doctors/today"><ArrowLeft size={14} aria-hidden="true" /> Work today</Link>
    : <span className="ddx-eyebrow">Doctor Dekho</span>;
}

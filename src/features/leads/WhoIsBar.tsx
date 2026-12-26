import { useState } from 'react';
import { toast } from 'sonner';
import { leadsService, leadsError } from './leadsService';
import { WHO_LABELS, type WhoIs } from './leadStages';
import './leads.css';

// "Who is this?" on a WhatsApp, Facebook or Instagram chat (lead funnel, script 68). A hospital or doctor chat becomes
// a lead in Enquiry, or joins the lead with the same phone; patients stay in the inbox as before.

interface Props {
  channel: 'whatsapp' | 'social';
  contactId: string;
  whoIs?: WhoIs | null;
  whoIsBy?: string | null;
  whoIsSuggested?: string | null;
  leadId?: string | null;
  canEdit: boolean;
  onChanged?: (who: WhoIs, leadId: string | null) => void;
}

const ORDER: WhoIs[] = ['patient', 'hospital', 'other'];

export default function WhoIsBar({ channel, contactId, whoIs, whoIsBy, whoIsSuggested, leadId, canEdit, onChanged }: Props) {
  const [busy, setBusy] = useState(false);
  const [current, setCurrent] = useState<WhoIs | null>(whoIs ?? null);
  const [by, setBy] = useState<string | null>(whoIsBy ?? null);
  const [lead, setLead] = useState<string | null>(leadId ?? null);
  const suggested = whoIsSuggested === 'hospital' || whoIsSuggested === 'patient' ? (whoIsSuggested as WhoIs) : null;

  const pick = async (who: WhoIs) => {
    if (busy || who === current) return;
    setBusy(true);
    try {
      const r = await leadsService.who(channel, contactId, who);
      setCurrent(who);
      setBy('you');
      setLead(r.data.leadId ?? null);
      toast.success(r.message ?? 'Saved.');
      onChanged?.(who, r.data.leadId ?? null);
    } catch (e) {
      toast.error(leadsError(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="ld-who" aria-label="Who is this">
      <b className="ld-who-q">Who is this?</b>
      <div role="group" aria-label="Who is this" className="ld-who-opts">
        {ORDER.map(w => (
          <button key={w} type="button" className={`ld-who-btn${current === w ? ' on' : ''}${!current && suggested === w ? ' sug' : ''}`}
            aria-pressed={current === w} disabled={!canEdit || busy} onClick={() => pick(w)}>
            {WHO_LABELS[w]}
          </button>
        ))}
      </div>
      <span className="ld-who-note">
        {current
          ? <>Set by {by ?? 'someone'}{current === 'hospital' && lead ? ' · this chat is a lead in the funnel' : ''}.</>
          : suggested
            ? <>Looks like {suggested === 'hospital' ? 'a hospital or doctor' : 'a patient'} from the first messages: tap to confirm.</>
            : <>Not sorted yet. Only hospital or doctor chats become leads.</>}
      </span>
    </section>
  );
}

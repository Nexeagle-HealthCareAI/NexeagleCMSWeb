import { Plus, X } from 'lucide-react';
import { MAX_PHONES } from './drafts';

// Up to three optional phone numbers for the team (the doctor's own, or a clinic's besides reception). They are never shown on
// Doctor Dekho. One box to start; "Another number" adds a box once the last one has something in it.

interface Props {
  label: string;
  /** Names each box for screen readers: "Doctor's number 1". */
  name: string;
  values: string[];
  onChange: (values: string[]) => void;
}

export default function PhoneList({ label, name, values, onChange }: Props) {
  const boxes = values.length ? values : [''];
  const set = (i: number, v: string) => onChange(boxes.map((x, j) => (j === i ? v : x)));
  const remove = (i: number) => onChange(boxes.filter((_, j) => j !== i));
  return (
    <div className="hw-field df-phones" role="group" aria-label={label}>
      <span>{label} <span className="df-opt">optional, team only</span></span>
      {boxes.map((v, i) => (
        <span key={i} className="df-phone">
          <input type="tel" inputMode="tel" aria-label={`${name} ${i + 1}`} value={v} onChange={(e) => set(i, e.target.value)} placeholder={i === 0 ? '98765 43210' : ''} autoComplete="off" />
          {(boxes.length > 1 || v) && <button type="button" className="df-phone-x" aria-label={`Remove ${name.toLowerCase()} ${i + 1}`} onClick={() => remove(i)}><X size={15} /></button>}
        </span>
      ))}
      {boxes.length < MAX_PHONES && boxes[boxes.length - 1].trim() !== '' && (
        <button type="button" className="df-chip sm df-phone-add" onClick={() => onChange([...boxes, ''])}><Plus size={13} /> Another number</button>
      )}
    </div>
  );
}

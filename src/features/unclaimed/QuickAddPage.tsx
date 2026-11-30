import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Camera, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import DoctorForm from './DoctorForm';
import { draftFrom } from './drafts';
import { errorMessage, unclaimedService, type DoctorWrite, type QuickRead, type Specialty } from './unclaimedService';
import '../healthWiki/healthWiki.css';
import './unclaimed.css';

// Quick add: a photo of the clinic's signboard or the doctor's visiting card, or text pasted from the clinic's website, read by AI into
// the form. Nothing is saved until the person has checked it; it is saved as a draft.
export default function QuickAddPage() {
  const navigate = useNavigate();
  const [photo, setPhoto] = useState<File | null>(null);
  const [text, setText] = useState('');
  const [reading, setReading] = useState(false);
  const [read, setRead] = useState<QuickRead | null>(null);
  const [draft, setDraft] = useState<DoctorWrite | null>(null);
  const [specialties, setSpecialties] = useState<Specialty[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => { unclaimedService.specialties().then(setSpecialties).catch(() => undefined); }, []);
  const preview = useMemo(() => (photo ? URL.createObjectURL(photo) : null), [photo]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const readIt = async () => {
    setReading(true);
    try {
      const r = await unclaimedService.quickRead(photo, text);
      if (!r) throw new Error();
      setRead(r);
      setDraft(draftFrom(r, specialties));
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setReading(false);
    }
  };

  const save = async (body: DoctorWrite) => {
    setSaving(true);
    try {
      const r = await unclaimedService.create(body);
      toast.success('Saved as a draft.');
      navigate(`/doctors/unclaimed/${r.doctorId}`);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="hw-page">
      <Link to="/doctors/unclaimed" className="hw-crumb"><ArrowLeft size={14} /> Unclaimed doctors</Link>
      <div className="hw-top">
        <div>
          <h1 className="hw-h1"><Sparkles size={22} /> Quick add a doctor</h1>
          <p className="hw-sub">Take a photo of the signboard or visiting card, or paste the clinic's text. Check every field before saving.</p>
        </div>
      </div>

      <div className="ud-split">
        <div className="hw-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <label className="ud-drop">
            <Camera size={22} /><br />
            {photo ? photo.name : 'Choose a photo (JPG, PNG or WebP, up to 4 MB)'}
            <input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" style={{ display: 'none' }} aria-label="Photo of the signboard or card"
              onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
          </label>
          {preview && <img src={preview} alt="The photo to read" style={{ maxWidth: '100%', borderRadius: 10 }} />}
          <label className="hw-field">Or paste text
            <textarea rows={5} value={text} onChange={(e) => setText(e.target.value)} placeholder="Dr. S. Rahman, MS, MCh (Urology). Seemanchal Nursing Home, Line Bazar, Purnea. Mon, Wed 5–8 pm." />
          </label>
          <button type="button" className="hw-btn hw-btn-primary" disabled={reading || (!photo && !text.trim())} onClick={readIt}>
            <Sparkles size={16} /> {reading ? 'Reading…' : 'Read it'}
          </button>
          {read?.phoneKind === 'mobile' && (
            <div className="hw-banner warn">The number {read.phone} looks like a mobile. Add it only if it is the clinic's published reception number, never a doctor's personal one.</div>
          )}
          {read && read.unsure.length > 0 && <p className="ud-muted">Outlined fields: the AI was not sure. Check them.</p>}
        </div>
        {draft ? <DoctorForm initial={draft} unsure={read?.unsure ?? []} saving={saving} submitLabel="Save as draft" onSubmit={save} />
          : <div className="hw-card hw-empty">The form appears here after reading.</div>}
      </div>
    </div>
  );
}

import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Camera, Download, FileSpreadsheet, Sparkles, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { useAuthStore } from '../../store/useAuthStore';
import DoctorDekhoTabs from './DoctorDekhoTabs';
import DoctorForm from './DoctorForm';
import { draftFor, draftFrom, toWrite } from './drafts';
import { PERM, errorMessage, unclaimedService, type DoctorWrite, type DuplicateMatch, type ImportResult, type QuickRead, type Specialty } from './unclaimedService';
import '../healthWiki/healthWiki.css';
import './unclaimed.css';

// Add a doctor: one box for everything. Drop or paste a signboard photo, paste text from a website, or drop the field team's Excel
// sheet. A photo or text is read by AI into the form (only the unsure fields are outlined); a sheet is checked row by row. Before a
// new doctor is saved, we look for the same doctor already listed: the same registration number anywhere, or a similar name in the
// same town. Then the new clinic can be added to the existing profile instead, so a doctor never has two pages.

const isSheet = (f: File) => /\.(xlsx|csv)$/i.test(f.name);
const isPhoto = (f: File) => /^image\/(jpeg|png|webp)$/.test(f.type);
// The form being filled is kept on the device as it is typed (see DoctorForm), so a dropped connection or a closed tab loses nothing.
const KEPT = 'ud.add.draft';
const readKept = (): DoctorWrite | null => {
  try { const v = localStorage.getItem(KEPT); return v ? (JSON.parse(v) as DoctorWrite) : null; } catch { return null; }
};
const forgetKept = () => { try { localStorage.removeItem(KEPT); } catch { /* ignore */ } };

export default function AddDoctorPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const forSpecialty = params.get('specialty');
  const forTown = params.get('town');
  const [specialties, setSpecialties] = useState<Specialty[]>([]);
  const [over, setOver] = useState(false);
  const [text, setText] = useState('');
  const [photo, setPhoto] = useState<File | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [read, setRead] = useState<QuickRead | null>(null);
  const [draft, setDraft] = useState<DoctorWrite | null>(null);
  const [dups, setDups] = useState<DuplicateMatch[]>([]);
  const [different, setDifferent] = useState(false);
  const [sheet, setSheet] = useState<{ file: File; results: ImportResult[]; ready: number; created?: number } | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const dupBox = useRef<HTMLDivElement>(null);
  const canPublish = (useAuthStore((s) => s.permissions) || []).includes(PERM.publish);
  const [kept, setKept] = useState<DoctorWrite | null>(() => readKept());

  useEffect(() => { unclaimedService.specialties().then(setSpecialties).catch(() => undefined); }, []);
  const preview = useMemo(() => (photo ? URL.createObjectURL(photo) : null), [photo]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const lookForDuplicates = async (d: DoctorWrite) => {
    const city = d.chambers.map((c) => c.newClinic?.city).find(Boolean) ?? undefined;
    const found = await unclaimedService.duplicates({ name: d.fullName, registrationNumber: d.registrationNumber, city }).catch(() => []);
    setDups(found);
    return found;
  };

  const readIt = async (p: File | null, t: string) => {
    setBusy('Reading…');
    setSheet(null);
    try {
      const r = await unclaimedService.quickRead(p, t);
      if (!r) throw new Error();
      const d = draftFrom(r, specialties);
      setRead(r);
      startDraft(d);
      setDifferent(false);
      await lookForDuplicates(d);
    } catch (e) { toast.error(errorMessage(e)); }
    finally { setBusy(null); }
  };

  const checkSheet = async (file: File, commit: boolean) => {
    setBusy(commit ? 'Adding…' : 'Checking the rows…');
    setDraft(null);
    try {
      const r = await unclaimedService.importFile(file, commit);
      setSheet({ file, results: r.results, ready: r.ready, created: commit ? r.created ?? 0 : undefined });
      if (commit) toast.success(`${r.created ?? 0} doctors added as drafts.`);
    } catch (e) { toast.error(errorMessage(e)); }
    finally { setBusy(null); }
  };

  const take = (files: FileList | File[] | null) => {
    const f = files && Array.from(files)[0];
    if (!f) return;
    if (isSheet(f)) void checkSheet(f, false);
    else if (isPhoto(f)) { setPhoto(f); void readIt(f, text); }
    else toast.error('Use a JPG, PNG or WebP photo, or an .xlsx or .csv sheet.');
  };

  // A photo pasted anywhere on the page is read straight away.
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const f = Array.from(e.clipboardData?.files ?? []).find(isPhoto);
      if (f) { e.preventDefault(); setPhoto(f); void readIt(f, text); }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  });

  const startDraft = (d: DoctorWrite) => { forgetKept(); setKept(null); setDraft(d); };

  const save = async (body: DoctorWrite, publish: boolean) => {
    if (!different) {
      const found = await lookForDuplicates(body);
      // The CMS scrolls its main panel, not the window, so bring the notice itself into view (on a phone it is far above the bar).
      if (found.length > 0) { toast.error('This doctor may already be listed. Choose what to do above.'); requestAnimationFrame(() => dupBox.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })); return; }
    }
    setBusy('Saving…');
    try {
      const r = await unclaimedService.create(body);
      forgetKept();
      if (publish) {
        // Saved either way; if publishing is refused the doctor stays a draft and its page says what is missing.
        try { await unclaimedService.publish(r.doctorId); toast.success('Saved and published on Doctor Dekho.'); }
        catch (e) { toast.error(`Saved as a draft, not published: ${errorMessage(e)}`); }
      } else toast.success('Saved as a draft.');
      navigate(`/doctors/unclaimed/${r.doctorId}`);
    } catch (e) { toast.error(errorMessage(e)); }
    finally { setBusy(null); }
  };

  // The same doctor at a new clinic: add the clinic to the existing profile, so the page, its address and its history stay one.
  const addToExisting = async (m: DuplicateMatch) => {
    if (!draft) return;
    setBusy('Adding the clinic…');
    try {
      const existing = await unclaimedService.doctor(m.doctorId);
      if (!existing) throw new Error();
      const body = toWrite(existing);
      body.chambers = [...body.chambers, ...draft.chambers.map((c) => ({ ...c, chamberId: null, isPrimary: false }))];
      await unclaimedService.update(m.doctorId, body);
      toast.success(`Added to ${m.name}’s profile.`);
      navigate(`/doctors/unclaimed/${m.doctorId}`);
    } catch (e) { toast.error(errorMessage(e)); }
    finally { setBusy(null); }
  };

  const bad = sheet?.results.filter((r) => !r.ok) ?? [];
  const template = async () => {
    try {
      const blob = await unclaimedService.template();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'unclaimed-doctors-template.xlsx';
      a.click();
      URL.revokeObjectURL(a.href);
    } catch (e) { toast.error(errorMessage(e)); }
  };

  return (
    <div className="hw-page">
      <div className="hw-top">
        <div>
          <h1 className="hw-h1"><UserPlus size={24} /> Add a doctor</h1>
          <p className="hw-sub">One box for a photo, text or an Excel sheet. You only fill in what couldn’t be read.</p>
        </div>
        <button type="button" className="hw-btn ad-hide-phone" onClick={template}><Download size={16} /> Excel template</button>
      </div>
      <DoctorDekhoTabs />

      {(forSpecialty || forTown) && (
        <div className="hw-banner" role="note">
          Adding a {forSpecialty ?? ''} doctor{forTown ? ` in ${forTown}` : ''}: people looked for one and found nobody. Drop a photo, paste text, or fill in by hand.
        </div>
      )}
      {kept && !draft && (
        <div className="hw-banner" role="note" style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <span>You were adding {kept.fullName.trim() || 'a doctor'} and didn’t save. Carry on from where you stopped?</span>
          <span className="hw-actions">
            <button type="button" className="hw-btn hw-btn-primary hw-sm" onClick={() => { setRead(null); setSheet(null); setDups([]); setDraft(kept); setKept(null); }}>Carry on</button>
            <button type="button" className="hw-btn hw-sm" onClick={() => { forgetKept(); setKept(null); }}>Discard</button>
          </span>
        </div>
      )}
      <section className={`ad-drop ${over ? 'over' : ''}`} aria-label="Add from a photo, text or sheet"
        onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); take(e.dataTransfer.files); }}>
        <div className="ad-phone">
          <button type="button" className="df-btn primary" disabled={!!busy} onClick={() => camera.current?.click()}><Camera size={18} /> Take a photo</button>
          <button type="button" className="df-btn" disabled={!!busy} onClick={() => { setRead(null); setSheet(null); setDups([]); startDraft(draftFor(forSpecialty, forTown, specialties)); }}>Fill in by hand</button>
          <input ref={camera} type="file" accept="image/*" capture="environment" style={{ display: 'none' }} aria-label="Take a photo" onChange={(e) => take(e.target.files)} />
        </div>
        <b className="ad-desk" style={{ fontSize: 17 }}>Drop a signboard photo or an Excel sheet here, or paste what you have</b>
        <span className="ud-muted ad-desk">A photo or text becomes one draft. A sheet becomes many. A photo can also be pasted with Ctrl V.</span>
        <textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} aria-label="Text to read"
          onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && text.trim()) void readIt(photo, text); }}
          placeholder="Dr. S. Rahman, MS, MCh (Urology). Seemanchal Nursing Home, Line Bazar, Purnea. Mon, Wed 5–8 pm." />
        <div className="hw-actions" style={{ justifyContent: 'center' }}>
          <button type="button" className="hw-btn hw-btn-primary" disabled={!!busy || !text.trim()} onClick={() => readIt(photo, text)}><Sparkles size={16} /> Read the text</button>
          <button type="button" className="hw-btn ad-desk" disabled={!!busy} onClick={() => picker.current?.click()}><FileSpreadsheet size={16} /> Choose a photo or sheet</button>
          <button type="button" className="hw-btn ad-desk" disabled={!!busy} onClick={() => { setRead(null); setSheet(null); setDups([]); startDraft(draftFor(forSpecialty, forTown, specialties)); }}>Fill in by hand</button>
          <input ref={picker} type="file" accept="image/jpeg,image/png,image/webp,.xlsx,.csv" style={{ display: 'none' }} aria-label="Photo or sheet" onChange={(e) => take(e.target.files)} />
        </div>
        {busy && <span role="status" className="ud-muted">{busy}</span>}
      </section>

      {draft && (
        <div className="ud-split" style={{ marginTop: 16 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0 }}>
            {dups.length > 0 && !different && (
              <div className="ad-dup" role="alert" ref={dupBox} style={{ scrollMarginTop: 72 }}>
                {dups.map((m) => (
                  <div key={m.doctorId} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <span><b>{m.name}</b> is already listed{m.clinicName ? ` at ${m.clinicName}${m.city ? `, ${m.city}` : ''}` : ''} ({m.status}){m.reason === 'registration' ? ', with the same registration number' : ', with a similar name in the same town'}.</span>
                    <div className="hw-actions">
                      <button type="button" className="hw-btn hw-btn-primary" disabled={!!busy} onClick={() => addToExisting(m)}>Add this clinic to {m.name}’s profile</button>
                      <button type="button" className="hw-btn" onClick={() => navigate(`/doctors/unclaimed/${m.doctorId}`)}>Open it</button>
                    </div>
                  </div>
                ))}
                <button type="button" className="hw-btn" style={{ alignSelf: 'flex-start' }} onClick={() => setDifferent(true)}>It’s a different doctor</button>
              </div>
            )}
            {read?.phoneKind === 'mobile' && <div className="hw-banner warn">The number {read.phone} looks like a mobile. Add it only if it is the clinic’s published reception number, never a doctor’s personal one.</div>}
            {read && read.unsure.length > 0 && <p className="ud-muted">Outlined fields: the AI was not sure. Check them.</p>}
            {preview && <img src={preview} alt="The photo that was read" style={{ maxWidth: '100%', borderRadius: 10 }} />}
          </div>
          <DoctorForm initial={draft} unsure={read?.unsure ?? []} saving={busy === 'Saving…'} mode="add" canPublish={canPublish} keepAs={KEPT} suggestSpecialty={forSpecialty} onSubmit={save} />
        </div>
      )}

      {sheet && (
        <section className="hw-panel" style={{ marginTop: 16, padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }} aria-label="Rows in the sheet">
          <div className="hw-actions" style={{ alignItems: 'center' }}>
            <b>{sheet.file.name}</b>
            <span className="ud-muted">{sheet.ready} of {sheet.results.length} rows ready{bad.length ? ` · ${bad.length} to fix in the file` : ''}{sheet.created !== undefined ? ` · ${sheet.created} added` : ''}</span>
            {sheet.created === undefined && (
              <button type="button" className="hw-btn hw-btn-primary" style={{ marginLeft: 'auto' }} disabled={!!busy || sheet.ready === 0} onClick={() => checkSheet(sheet.file, true)}>
                Add the {sheet.ready} ready rows as drafts
              </button>
            )}
          </div>
          {bad.length > 0 && (
            <div className="hw-tbl">
              <table>
                <thead><tr><th>Row</th><th>What to fix</th></tr></thead>
                <tbody>{bad.map((r) => <tr key={r.row} className="hw-static"><td>{r.row}</td><td>{r.problems.join(' ')}</td></tr>)}</tbody>
              </table>
            </div>
          )}
          <span className="ud-muted">Specialty and town spellings are matched for you, and a doctor already at the same clinic is never added twice.</span>
        </section>
      )}
    </div>
  );
}

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Camera, Download, FileSpreadsheet, FileText, Sparkles, UserPlus, X } from 'lucide-react';
import { toast } from 'sonner';
import { useAuthStore } from '../../store/useAuthStore';
import DoctorForm from './DoctorForm';
import { usePhone } from './usePhone';
import { draftFor, hasContent, readTown, readToForm, toWrite } from './drafts';
import { PERM, errorMessage, notifyDoctorsChanged, unclaimedService, type DoctorWrite, type DuplicateMatch, type ImportResult, type QuickRead, type Specialty } from './unclaimedService';
import '../healthWiki/healthWiki.css';
import './unclaimed.css';

// Add a doctor, a pop-up over the Doctors list (full screen on a phone). It opens on the form: fill it by hand, or let the AI fill it
// from a photo of the clinic's board or pasted text (fields it read carry a "Read" tag, unsure ones are outlined). Many doctors at
// once go in as an Excel sheet, checked row by row, from the link in the header. Before a
// new doctor is saved, we look for the same doctor already listed: the same registration number anywhere, or a similar name in the
// same town. Then the new clinic can be added to the existing profile instead, so a doctor never has two pages.

const isSheet = (f: File) => /\.(xlsx|csv)$/i.test(f.name);
const isPhoto = (f: File) => /^image\/(jpeg|png|webp)$/.test(f.type);
// The form being filled is kept on the device as it is typed (see DoctorForm), so a dropped connection or a closed tab loses nothing.
const KEPT = 'ud.add.draft';
const readKept = (): DoctorWrite | null => {
  // An empty form is not offered back: only one with a name, a clinic or OPD days.
  try { const v = localStorage.getItem(KEPT); const d = v ? (JSON.parse(v) as DoctorWrite) : null; return hasContent(d) ? d : null; } catch { return null; }
};
const forgetKept = () => { try { localStorage.removeItem(KEPT); } catch { /* ignore */ } };

/** The "may already be listed" warning, so it can be taken down once the person has chosen what to do. */
const DUP_TOAST = 'ud-duplicate';

export default function AddDoctorPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const forSpecialty = params.get('specialty');
  const forTown = params.get('town');
  // Opened from a red square on the Overview: people looked for this specialty in this town and found nobody.
  const foundNobody = params.get('found') === 'nobody';
  const [specialties, setSpecialties] = useState<Specialty[]>([]);
  const [over, setOver] = useState(false);
  const [text, setText] = useState('');
  const [photo, setPhoto] = useState<File | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [read, setRead] = useState<QuickRead | null>(null);
  const [draft, setDraft] = useState<DoctorWrite>(() => draftFor(forSpecialty, forTown || readTown() || null, []));
  const [pasting, setPasting] = useState(false);
  const [readFrom, setReadFrom] = useState<'photo' | 'text' | null>(null);
  const [sheetMode, setSheetMode] = useState(false);
  const phone = usePhone();
  const [dups, setDups] = useState<DuplicateMatch[]>([]);
  const [different, setDifferent] = useState(false);
  const [sheet, setSheet] = useState<{ file: File; results: ImportResult[]; ready: number; created?: number } | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const dupBox = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);

  // A pop-up over the Doctors list: Escape or the cross closes it, and the page behind stays still while it is open. Whatever
  // was typed is kept on the device, so closing never loses a half-filled doctor.
  const close = useCallback(() => navigate('/doctors/unclaimed'), [navigate]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('.ne-pal-backdrop')) close(); };
    window.addEventListener('keydown', onKey);
    const behind = [document.body, document.querySelector<HTMLElement>('.main-content')].filter((x): x is HTMLElement => !!x);
    const was = behind.map((el) => el.style.overflow);
    behind.forEach((el) => { el.style.overflow = 'hidden'; });
    return () => { window.removeEventListener('keydown', onKey); behind.forEach((el, i) => { el.style.overflow = was[i]; }); };
  }, [close]);
  // Each step starts at its top.
  const stage = sheetMode ? 'sheet' : 'form';
  useEffect(() => { body.current?.scrollTo?.({ top: 0 }); }, [stage]);
  const canPublish = (useAuthStore((s) => s.permissions) || []).includes(PERM.publish);
  const [kept, setKept] = useState<DoctorWrite | null>(() => readKept());

  // The AI can answer before the specialty list has loaded (often on a slow phone); a read waits for the list, so the specialty it
  // found is not dropped.
  const specialtiesLoad = useRef<Promise<Specialty[]> | null>(null);
  const loadSpecialties = () => (specialtiesLoad.current ??= unclaimedService.specialties().catch(() => [] as Specialty[]));
  useEffect(() => { void loadSpecialties().then(setSpecialties); }, []);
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
      // Where the details came from follows how they came in: a photo of the board, or text from a website or message.
      const f = readToForm(r, specialties.length ? specialties : await loadSpecialties());
      const d = { ...f.draft, source: p ? 'signboard' : 'clinic_website' };
      setRead({ ...r, unsure: f.unsure });
      setReadFrom(p ? 'photo' : 'text');
      setPasting(false);
      setSheetMode(false);
      startDraft(d);
      setDifferent(false);
      await lookForDuplicates(d);
    } catch (e) { toast.error(errorMessage(e)); }
    finally { setBusy(null); }
  };

  const checkSheet = async (file: File, commit: boolean) => {
    setBusy(commit ? 'Adding…' : 'Checking the rows…');
    setSheetMode(true);
    try {
      const r = await unclaimedService.importFile(file, commit);
      setSheet({ file, results: r.results, ready: r.ready, created: commit ? r.created ?? 0 : undefined });
      if (commit) {
        const n = r.created ?? 0;
        toast.success(`${n} ${n === 1 ? 'doctor' : 'doctors'} added as drafts.`);
        if (n > 0) notifyDoctorsChanged();
      }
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

  // What was in the form when Save was pressed: "Add this clinic to … profile" adds the clinic as typed, not the form it started from.
  const [lastBody, setLastBody] = useState<DoctorWrite | null>(null);
  const save = async (body: DoctorWrite, publish: boolean) => {
    setLastBody(body);
    if (!different) {
      const found = await lookForDuplicates(body);
      // The CMS scrolls its main panel, not the window, so bring the notice itself into view (on a phone it is far above the bar).
      if (found.length > 0) { toast.error('This doctor may already be listed. Choose what to do above.', { id: DUP_TOAST }); requestAnimationFrame(() => dupBox.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })); return; }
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
      toast.dismiss(DUP_TOAST);
      navigate(`/doctors/unclaimed/${r.doctorId}`);
    } catch (e) { toast.error(errorMessage(e)); }
    finally { setBusy(null); }
  };

  // The same doctor at a new clinic: add the clinic to the existing profile, so the page, its address and its history stay one.
  const addToExisting = async (m: DuplicateMatch) => {
    setBusy('Adding the clinic…');
    try {
      const existing = await unclaimedService.doctor(m.doctorId);
      if (!existing) throw new Error();
      const body = toWrite(existing);
      body.chambers = [...body.chambers, ...(lastBody ?? draft).chambers.map((c) => ({ ...c, chamberId: null, isPrimary: false }))];
      await unclaimedService.update(m.doctorId, body);
      toast.dismiss(DUP_TOAST);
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

  const backToForm = () => { setSheetMode(false); setSheet(null); };
  const readAnother = () => { setRead(null); setReadFrom(null); setPhoto(null); setPasting(true); };
  const step = sheetMode ? 'Many doctors at once, checked row by row' : read ? 'Check what was read, choose the clinic’s consent, then save' : 'About a minute. Five things are needed to publish; the rest can wait.';

  return createPortal(
    <div className="adm-back" onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div className={`adm ${sheetMode ? '' : 'adm-wide'}`} role="dialog" aria-modal="true" aria-labelledby="adm-title"
        onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={(e) => { if (e.currentTarget === e.target) setOver(false); }}
        onDrop={(e) => { e.preventDefault(); setOver(false); take(e.dataTransfer.files); }}>
        <header className="adm-head">
          {sheetMode && <button type="button" className="adm-icon" aria-label="Back to the form" onClick={backToForm}><ArrowLeft size={20} /></button>}
          <span className="adm-badge" aria-hidden="true"><UserPlus size={20} /></span>
          <div className="adm-title">
            <h2 id="adm-title">Add a doctor</h2>
            <span className="ud-muted">{step}</span>
          </div>
          {!sheetMode && (
            <button type="button" className="adm-link" onClick={() => setSheetMode(true)}>
              <FileSpreadsheet size={16} /><span className="ad-hide-phone">Many doctors? Upload an Excel sheet</span><span className="ad-phone-only">Excel</span>
            </button>
          )}
          <button type="button" className="adm-icon" aria-label="Close" onClick={close}><X size={20} /></button>
        </header>
        <input ref={camera} type="file" accept="image/*" capture="environment" hidden aria-label="Take a photo" onChange={(e) => take(e.target.files)} />
        <input ref={picker} type="file" accept=".xlsx,.csv,image/jpeg,image/png,image/webp" hidden aria-label="Photo or sheet" onChange={(e) => take(e.target.files)} />

        <div className={`adm-body ${over ? 'over' : ''}`} ref={body}>
          {(forSpecialty || forTown) && !sheetMode && (
            <div className="hw-banner" role="note">Adding a {forSpecialty ?? ''} doctor{forTown ? ` in ${forTown}` : ''}{foundNobody ? ': people looked for one and found nobody.' : '.'}</div>
          )}
          {kept && !sheetMode && (
            <div className="hw-banner adm-kept" role="note">
              <span>You were adding <b>{kept.fullName.trim() || 'a doctor'}</b> and didn’t save. Carry on from where you stopped?</span>
              <span className="hw-actions">
                <button type="button" className="hw-btn hw-btn-primary hw-sm" onClick={() => { setRead(null); setReadFrom(null); setDups([]); setDraft(kept); setKept(null); }}>Carry on</button>
                <button type="button" className="hw-btn hw-sm" onClick={() => { forgetKept(); setKept(null); }}>Discard</button>
              </span>
            </div>
          )}

          {!sheetMode && !read && (
            <div className="adm-fill">
              <Sparkles size={22} className="adm-fill-ico" aria-hidden="true" />
              <div className="adm-fill-text"><b>Let the AI fill it</b><span className="ud-muted">From a photo of the clinic’s board, or text from a message or website. You check what it read.</span></div>
              <div className="adm-fill-btns">
                <button type="button" className="adm-fbtn" disabled={!!busy} onClick={() => camera.current?.click()}><Camera size={18} /> {phone ? 'Photo' : 'Photo of the board'}</button>
                <button type="button" className={`adm-fbtn ${pasting ? 'on' : ''}`} aria-expanded={pasting} disabled={!!busy} onClick={() => setPasting((v) => !v)}><FileText size={18} /> Paste text</button>
              </div>
              {pasting && (
                <div className="adm-paste">
                  <textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} aria-label="Text to read" autoFocus
                    onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && text.trim()) void readIt(photo, text); }}
                    placeholder="Dr. S. Rahman, MS, MCh (Urology). Seemanchal Nursing Home, Line Bazar, Purnea. Mon, Wed 5–8 pm." />
                  <button type="button" className="df-btn primary adm-read" disabled={!!busy || !text.trim()} onClick={() => readIt(photo, text)}><Sparkles size={16} /> Read the text</button>
                </div>
              )}
              {!phone && !pasting && <span className="ud-muted adm-hint">Or drop a photo here, or paste one with Ctrl V.</span>}
            </div>
          )}
          {busy && <div role="status" className="adm-busy"><span className="adm-spin" aria-hidden="true" />{busy}</div>}

          {!sheetMode && (
            <>
              {read && (
                <div className="adm-read-from">
                  {preview && <img src={preview} alt="The photo that was read" />}
                  <div className="adm-read-text">
                    <b>Read from the {readFrom === 'photo' ? 'photo' : 'text'}</b>
                    <span className="ud-muted">{read.unsure.length > 0 ? 'Fields marked Read were read. Check the outlined ones, then choose the clinic’s consent.' : 'Fields marked Read were read. Check them, then choose the clinic’s consent.'}</span>
                  </div>
                  <button type="button" className="hw-btn hw-sm" onClick={readAnother}>Read another</button>
                </div>
              )}
              {dups.length > 0 && !different && (
                <div className="ad-dup" role="alert" ref={dupBox} style={{ scrollMarginTop: 12 }}>
                  {dups.map((m) => (
                    <div key={m.doctorId} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <span><b>Already listed?</b> {m.name} is on Doctor Dekho{m.clinicName ? ` at ${m.clinicName}${m.city ? `, ${m.city}` : ''}` : ''} ({m.status}){m.reason === 'registration' ? ', with the same registration number' : ', with a similar name in the same town'}.</span>
                      <div className="hw-actions">
                        <button type="button" className="hw-btn hw-btn-primary" disabled={!!busy} onClick={() => addToExisting(m)}>Add this clinic to {m.name}’s profile</button>
                        <button type="button" className="hw-btn" onClick={() => { toast.dismiss(DUP_TOAST); navigate(`/doctors/unclaimed/${m.doctorId}`); }}>Open it</button>
                      </div>
                    </div>
                  ))}
                  <button type="button" className="hw-btn" style={{ alignSelf: 'flex-start' }} onClick={() => { setDifferent(true); toast.dismiss(DUP_TOAST); }}>It’s a different doctor</button>
                </div>
              )}
              {read?.phoneKind === 'mobile' && <div className="hw-banner warn">The number {read.phone} looks like a mobile. Add it only if it is the clinic’s published reception number, never a doctor’s personal one.</div>}
              <DoctorForm initial={draft} unsure={read?.unsure ?? []} saving={busy === 'Saving…'} mode="add" canPublish={canPublish} keepAs={KEPT}
                suggestSpecialty={forSpecialty} wide={!phone} readFrom={readFrom} onSubmit={save} />
            </>
          )}

          {sheetMode && (
            <section className="df-card" aria-label="Rows in the sheet">
              {!sheet ? (
                <>
                  <h2 className="df-h">Add many doctors from an Excel sheet</h2>
                  <span className="ud-muted">Fill one row per doctor in the template, then upload it. Each row is checked before anything is added, and ready rows go in as drafts.</span>
                  <div className="hw-actions">
                    <button type="button" className="hw-btn" onClick={template}><Download size={15} /> Download the template</button>
                    <button type="button" className="hw-btn hw-btn-primary" disabled={!!busy} onClick={() => picker.current?.click()}><FileSpreadsheet size={15} /> Upload the sheet</button>
                  </div>
                </>
              ) : (
                <>
                  <div className="hw-actions" style={{ alignItems: 'center' }}>
                    <b>{sheet.file.name}</b>
                    <span className="ud-muted">{sheet.ready} of {sheet.results.length} rows ready{bad.length ? ` · ${bad.length} to fix in the file` : ''}{sheet.created !== undefined ? ` · ${sheet.created} added` : ''}</span>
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
                  <div className="df-bar">
                    {sheet.created === undefined
                      ? <button type="button" className="df-btn primary" disabled={!!busy || sheet.ready === 0} onClick={() => checkSheet(sheet.file, true)}>{sheet.ready === 1 ? 'Add the ready row as a draft' : `Add the ${sheet.ready} ready rows as drafts`}</button>
                      : <button type="button" className="df-btn primary" onClick={() => navigate('/doctors/unclaimed')}>See them in Doctors</button>}
                  </div>
                </>
              )}
            </section>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}

import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { AlertCircle, ArrowLeft, CheckCircle2, ClipboardList, Copy, Download, Film, Music, Play, RefreshCw, Upload } from 'lucide-react';
import { dayName, dayNum } from '../contentPlanner/plannerRules';
import { driveService } from '../drive/services/driveService';
import type { PostOption } from '../drive/types';
import { uploadParts, videoError, videoService } from './services/videoService';
import type { Brand, Lang, Shape, VideoAsset, VideoDetail, VideoList, VideoListItem, VideoTexts, VideoVersion } from './types';
import { CHECKLIST, STATUS, workerRunning } from './videoRules';
import './videos.css';

// Marketing → Videos: upload a recording, the video worker writes out what is said, Claude writes the cut plan
// (in Claude: "make the cut plan for <title>"), the worker renders each shape, a person approves one version, and the
// Content Planner's Send to Compose puts it on the Facebook or Instagram post. YouTube and the rest are posted by hand
// with the texts and the download here.

const BRANDS: { id: Brand; label: string }[] = [{ id: 'nexeagle', label: 'NexEagle' }, { id: 'doctordekho', label: 'Doctor Dekho' }];
const LANGS: { id: Lang; label: string }[] = [{ id: 'hi', label: 'Hindi' }, { id: 'hinglish', label: 'Hinglish' }, { id: 'en', label: 'English' }];
const SHAPES: { id: Shape; label: string }[] = [{ id: '9x16', label: 'Upright 9:16 (Reels, Shorts, Status)' }, { id: '16x9', label: 'Wide 16:9 (YouTube)' }, { id: '1x1', label: 'Square 1:1 (feed)' }];

const secs = (s: number) => (s >= 60 ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}` : `${s.toFixed(1)} s`);
const mb = (b: number) => `${(b / 1024 / 1024).toFixed(b > 100 * 1024 * 1024 ? 0 : 1)} MB`;
const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });
const copy = async (text: string) => {
  try { await navigator.clipboard.writeText(text); toast.success('Copied.'); } catch { toast.error('Could not copy; select the text and copy it.'); }
};

function WorkerLine({ list }: { list: VideoList }) {
  if (!list.storageReady) return <p className="vd-alert"><AlertCircle size={15} /> File storage is not set up on this server, so recordings cannot be uploaded yet.</p>;
  if (workerRunning(list.workerSeenAt)) return <p className="vd-okline"><CheckCircle2 size={15} /> Video worker running{list.workerInfo ? ` · ${list.workerInfo}` : ''}</p>;
  return (
    <p className="vd-alert"><AlertCircle size={15} /> The video worker is not running{list.workerSeenAt ? ` (last seen ${when(list.workerSeenAt)})` : ''}.
      Uploads wait until it starts: it is the cms-video container next to cms-api on the server.</p>
  );
}

function Poster({ videoId, posterKey, title }: { videoId: string; posterKey?: string | null; title: string }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!posterKey) return undefined;
    let live = true;
    let made: string | null = null;
    videoService.file(videoId, posterKey).then(b => { if (live) { made = URL.createObjectURL(b); setUrl(made); } }).catch(() => { /* placeholder stays */ });
    return () => { live = false; if (made) URL.revokeObjectURL(made); };
  }, [videoId, posterKey]);
  return url ? <img className="vd-poster" src={url} alt={`Frame from ${title}`} /> : <div className="vd-poster vd-noposter" aria-hidden="true"><Film size={28} /></div>;
}

function UploadCard({ list, onDone }: { list: VideoList; onDone: (id: string) => void }) {
  const [title, setTitle] = useState('');
  const [brand, setBrand] = useState<Brand>('nexeagle');
  const [lang, setLang] = useState<Lang>('hi');
  const [people, setPeople] = useState('');
  const [post, setPost] = useState('');
  const [posts, setPosts] = useState<PostOption[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => { driveService.posts().then(setPosts).catch(() => setPosts([])); }, []);
  const pieces = posts.filter((p, i) => posts.findIndex(q => q.contentId === p.contentId) === i);

  const start = async () => {
    if (!file) return;
    if (file.size > list.maxBytes) { toast.error('Videos can be up to 1.5 GB. Export it again at 1080p.'); return; }
    setProgress(0);
    try {
      const made = await videoService.create({ title: title.trim(), brand, lang, people: people.trim() || undefined, contentId: post || null, fileName: file.name, bytes: file.size });
      await uploadParts(videoService, made.videoId, file, made.partBytes, setProgress);
      const done = await videoService.uploaded(made.videoId);
      toast.success(done.message ?? 'Uploaded.');
      setTitle(''); setPeople(''); setPost(''); setFile(null);
      if (input.current) input.current.value = '';
      onDone(made.videoId);
    } catch (e) {
      toast.error(videoError(e));
    } finally {
      setProgress(null);
    }
  };

  return (
    <section className="vd-card" aria-label="Upload a recording">
      <h2 className="vd-h2"><Upload size={16} /> Upload a recording</h2>
      <div className="vd-grid3">
        <label className="vd-field"><span>Title</span><input value={title} onChange={e => setTitle(e.target.value)} maxLength={200} placeholder="What is 1HMS, in one minute" /></label>
        <label className="vd-field"><span>Brand</span>
          <select value={brand} onChange={e => setBrand(e.target.value as Brand)}>{BRANDS.map(b => <option key={b.id} value={b.id}>{b.label}</option>)}</select>
        </label>
        <label className="vd-field"><span>Spoken in</span>
          <select value={lang} onChange={e => setLang(e.target.value as Lang)}>{LANGS.map(l => <option key={l.id} value={l.id}>{l.label}</option>)}</select>
        </label>
        <label className="vd-field"><span>Who is on camera or named</span><input value={people} onChange={e => setPeople(e.target.value)} maxLength={400} placeholder="Md Tasquil Noori" /></label>
        <label className="vd-field"><span>For the planner piece</span>
          <select value={post} onChange={e => setPost(e.target.value)}>
            <option value="">Not linked yet</option>
            {pieces.map(p => <option key={p.contentId} value={p.contentId}>{p.title} · {dayName(p.day)} {dayNum(p.day)}</option>)}
          </select>
        </label>
        <label className="vd-field"><span>Recording</span><input ref={input} type="file" accept="video/*,.mp4,.mov,.m4v,.3gp,.mkv,.webm" onChange={e => setFile(e.target.files?.[0] ?? null)} /></label>
      </div>
      {progress != null ? (
        <div className="vd-progress" role="progressbar" aria-label="Uploading" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
          <span style={{ width: `${Math.max(2, progress * 100)}%` }} /><em>{Math.round(progress * 100)}%</em>
        </div>
      ) : (
        <div><button className="hw-btn hw-btn-primary" disabled={!file || !title.trim() || !list.storageReady} onClick={start}><Upload size={14} /> Upload</button>
          {file && <span className="vd-muted vd-small"> {file.name} · {mb(file.size)}</span>}</div>
      )}
      <p className="vd-muted vd-small">Keep the page open while it uploads; it goes up in 4 MB parts and picks up after a dropped connection.</p>
    </section>
  );
}

function Checklist() {
  return (
    <details className="vd-card vd-check">
      <summary className="vd-h2"><ClipboardList size={16} /> Before you record</summary>
      <ul>{CHECKLIST.map(c => <li key={c}>{c}</li>)}</ul>
      <p className="vd-muted vd-small">The week's recording slot and note are on the Content Planner's week.</p>
    </details>
  );
}

function Assets({ canEdit }: { canEdit: boolean }) {
  const [assets, setAssets] = useState<VideoAsset[]>([]);
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => { videoService.assets().then(r => setAssets(r.data)).catch(() => setAssets([])); }, []);
  useEffect(load, [load]);
  const add = async (file: File | undefined, kind: 'logo' | 'music', brand?: Brand) => {
    if (!file) return;
    setBusy(true);
    try { const r = await videoService.addAsset(file, kind, brand); toast.success(r.message ?? 'Saved.'); load(); } catch (e) { toast.error(videoError(e)); } finally { setBusy(false); }
  };
  return (
    <details className="vd-card">
      <summary className="vd-h2"><Music size={16} /> Logo and music</summary>
      <div className="vd-grid3">
        {BRANDS.map(b => {
          const logo = assets.find(a => a.kind === 'logo' && a.brand === b.id);
          return (
            <div key={b.id} className="vd-field"><span>{b.label} logo</span>
              <span className="vd-small">{logo ? logo.name : 'None yet: renders have no logo.'}</span>
              {canEdit && <input type="file" accept="image/png" disabled={busy} aria-label={`${b.label} logo (PNG)`} onChange={e => add(e.target.files?.[0], 'logo', b.id)} />}
            </div>
          );
        })}
        <div className="vd-field"><span>Music</span>
          <span className="vd-small">{assets.filter(a => a.kind === 'music').map(a => a.name).join(', ') || 'None yet.'}</span>
          {canEdit && <input type="file" accept="audio/mpeg,audio/mp4,audio/x-m4a,audio/wav" disabled={busy} aria-label="Add music (MP3, M4A, WAV)" onChange={e => add(e.target.files?.[0], 'music')} />}
        </div>
      </div>
      <p className="vd-muted vd-small">Use music you have the rights to. The logo goes in the top corner of every shape; a plan can turn it off.</p>
    </details>
  );
}

function VideoCards({ videos, open }: { videos: VideoListItem[]; open: (id: string) => void }) {
  if (videos.length === 0) return <p className="vd-empty">No recordings yet. Upload one above; Claude writes the cut plan once it is written out.</p>;
  return (
    <ul className="vd-cards">
      {videos.map(v => (
        <li key={v.videoId}>
          <button className="vd-vcard" onClick={() => open(v.videoId)}>
            <Poster videoId={v.videoId} posterKey={v.posterKey} title={v.title} />
            <span className="vd-vbody">
              <strong>{v.title}</strong>
              <span className={`vd-pill ${STATUS[v.status].cls}`}>{STATUS[v.status].label}</span>
              <span className="vd-small vd-muted">{v.brand === 'doctordekho' ? 'Doctor Dekho' : 'NexEagle'}{v.seconds > 0 ? ` · ${secs(v.seconds)}` : ''}{v.versions > 0 ? ` · ${v.versions} version${v.versions > 1 ? 's' : ''}` : ''}{v.approvedVersion ? ` · v${v.approvedVersion} approved` : ''}</span>
              {v.pieceTitle && <span className="vd-small vd-muted">For: {v.pieceTitle}</span>}
              {v.error && <span className="vd-small vd-badtext">{v.error}</span>}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function ListView({ open }: { open: (id: string) => void }) {
  const [list, setList] = useState<VideoList | null>(null);
  const [canEdit, setCanEdit] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => {
    videoService.list().then(r => { setList(r.data); setCanEdit(r.canEdit); setError(null); }).catch(e => setError(videoError(e)));
  }, []);
  useEffect(() => {
    load();
    const t = window.setInterval(load, 20_000);
    return () => window.clearInterval(t);
  }, [load]);
  if (error) return <p className="vd-alert"><AlertCircle size={15} /> {error}</p>;
  if (!list) return <p className="vd-muted">Loading…</p>;
  return (
    <>
      <WorkerLine list={list} />
      {canEdit && <UploadCard list={list} onDone={id => { load(); open(id); }} />}
      <Checklist />
      <Assets canEdit={canEdit} />
      <section className="vd-card" aria-label="Recordings">
        <h2 className="vd-h2"><Film size={16} /> Recordings</h2>
        <VideoCards videos={list.videos} open={open} />
      </section>
    </>
  );
}

function Player({ videoId, v }: { videoId: string; v: VideoVersion }) {
  const [url, setUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  const load = async () => {
    setBusy(true);
    try { setUrl(URL.createObjectURL(await videoService.file(videoId, v.key))); } catch (e) { toast.error(videoError(e)); } finally { setBusy(false); }
  };
  const download = async () => {
    try {
      const b = await videoService.file(videoId, v.key);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(b);
      a.download = `v${v.n}-${v.shape}.mp4`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
    } catch (e) { toast.error(videoError(e)); }
  };
  return (
    <div className={`vd-player vd-shape-${v.shape}`}>
      {url ? <video src={url} controls playsInline aria-label={`Version ${v.n}, ${v.shape}`} /> : (
        <button className="vd-playbtn" disabled={busy} onClick={load} aria-label={`Play version ${v.n} ${v.shape}`}><Play size={22} /></button>
      )}
      <div className="vd-small vd-muted">{v.shape} · {secs(v.seconds)} · {mb(v.bytes)} <button className="vd-link" onClick={download}><Download size={12} /> Download</button></div>
    </div>
  );
}

function TextsEditor({ d, canEdit, onSaved }: { d: VideoDetail; canEdit: boolean; onSaved: (d: VideoDetail) => void }) {
  const [t, setT] = useState<VideoTexts>(d.texts);
  const [tags, setTags] = useState(d.texts.tags.join(', '));
  const save = async () => {
    try {
      const r = await videoService.saveTexts(d.videoId, { ...t, tags: tags.split(',').map(x => x.trim()).filter(Boolean) });
      toast.success(r.message ?? 'Saved.'); onSaved(r.data);
    } catch (e) { toast.error(videoError(e)); }
  };
  const field = (label: string, key: 'youtubeTitle' | 'youtubeDescription' | 'caption', max: number, rows: number) => (
    <label className="vd-field"><span>{label} <em className="vd-count">{(t[key] ?? '').length}/{max}</em>
      {t[key] && <button type="button" className="vd-link" onClick={() => copy(t[key] ?? '')}><Copy size={12} /> Copy</button>}</span>
      {rows > 1 ? <textarea rows={rows} value={t[key] ?? ''} maxLength={max} disabled={!canEdit} onChange={e => setT({ ...t, [key]: e.target.value })} />
        : <input value={t[key] ?? ''} maxLength={max} disabled={!canEdit} onChange={e => setT({ ...t, [key]: e.target.value })} />}
    </label>
  );
  return (
    <section className="vd-card" aria-label="Texts for each platform">
      <h2 className="vd-h2">Texts for each platform</h2>
      {field('YouTube title', 'youtubeTitle', 100, 1)}
      {field('YouTube description', 'youtubeDescription', 5000, 5)}
      {field('Caption (Instagram, Facebook, Shorts)', 'caption', 2200, 4)}
      <label className="vd-field"><span>Tags, comma separated</span><input value={tags} disabled={!canEdit} onChange={e => setTags(e.target.value)} /></label>
      {canEdit && <div><button className="hw-btn" onClick={save}>Save texts</button></div>}
      <p className="vd-muted vd-small">Claude can write these from the transcript. YouTube, LinkedIn and X are posted by hand with the download; Facebook and Instagram go through Compose from the Content Planner.</p>
    </section>
  );
}

function PlanSummary({ d, canEdit, onSaved }: { d: VideoDetail; canEdit: boolean; onSaved: (d: VideoDetail) => void }) {
  const p = d.plan;
  const busyStatus = d.status === 'uploading' || d.status === 'uploaded' || d.status === 'transcribing';
  const render = async () => { try { const r = await videoService.render(d.videoId); toast.success(r.message ?? 'Rendering.'); onSaved(r.data); } catch (e) { toast.error(videoError(e)); } };
  return (
    <section className="vd-card" aria-label="Cut plan">
      <h2 className="vd-h2">Cut plan {p ? <span className="vd-muted vd-small">plan {d.planVersion} · {secs(d.planSeconds ?? 0)}</span> : null}</h2>
      {!p ? (
        <p className="vd-muted vd-small">{busyStatus ? 'Waiting for the recording to be written out.' : `No plan yet. In Claude, ask: "make the cut plan for the video ${d.title}". Claude reads the transcript, cuts retakes and pauses, adds the opening title, name strip and closing card, then saves the plan here.`}</p>
      ) : (
        <dl className="vd-plan">
          <div><dt>Kept</dt><dd>{p.keep.length} part{p.keep.length === 1 ? '' : 's'}: {p.keep.slice(0, 6).map(k => `${k.from.toFixed(1)}–${k.to.toFixed(1)}`).join(', ')}{p.keep.length > 6 ? ' …' : ''}</dd></div>
          <div><dt>Shapes</dt><dd>{p.shapes.map(s => SHAPES.find(x => x.id === s)?.label ?? s).join('; ')}</dd></div>
          <div><dt>Captions</dt><dd>{p.captions.on ? `${p.captions.style}, ${p.captions.position}${p.captions.lines.length ? ', written by hand' : ', from the spoken words'}` : 'off'}</dd></div>
          {p.hook && <div><dt>Opening title</dt><dd>{p.hook.text}</dd></div>}
          {p.nameStrip && <div><dt>Name strip</dt><dd>{p.nameStrip.name}{p.nameStrip.title ? ` · ${p.nameStrip.title}` : ''}</dd></div>}
          {p.ending && <div><dt>Closing card</dt><dd>{p.ending.lines.join(' / ')}</dd></div>}
          {p.notes && <div><dt>Why</dt><dd>{p.notes}</dd></div>}
        </dl>
      )}
      {canEdit && p && <div><button className="hw-btn hw-btn-primary" disabled={d.status === 'rendering'} onClick={render}><Film size={14} /> {d.status === 'rendering' ? 'Rendering…' : 'Render this plan'}</button></div>}
    </section>
  );
}

function DetailView({ id, back }: { id: string; back: () => void }) {
  const [d, setD] = useState<VideoDetail | null>(null);
  const [canEdit, setCanEdit] = useState(false);
  const [canApprove, setCanApprove] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const load = useCallback(() => {
    videoService.get(id).then(r => { setD(r.data); setCanEdit(r.canEdit); setCanApprove(r.canApprove); setError(null); }).catch(e => setError(videoError(e)));
  }, [id]);
  useEffect(load, [load]);
  const working = d?.status === 'uploaded' || d?.status === 'transcribing' || d?.status === 'rendering';
  useEffect(() => {
    if (!working) return undefined;
    const t = window.setInterval(load, 10_000);
    return () => window.clearInterval(t);
  }, [working, load]);

  if (error) return <p className="vd-alert"><AlertCircle size={15} /> {error}</p>;
  if (!d) return <p className="vd-muted">Loading…</p>;
  const act = async (f: () => Promise<{ data: VideoDetail; message?: string }>) => {
    try { const r = await f(); setD(r.data); if (r.message) toast.success(r.message); } catch (e) { toast.error(videoError(e)); }
  };
  const byN = [...new Set(d.versions.map(v => v.n))];

  return (
    <>
      <button className="vd-back" onClick={back}><ArrowLeft size={15} /> Videos</button>
      <div className="vd-head">
        <div>
          <h1 className="vd-h1"><Film size={24} /> {d.title}</h1>
          <p className="hw-sub">
            <span className={`vd-pill ${STATUS[d.status].cls}`}>{STATUS[d.status].label}</span>{' '}
            {d.brand === 'doctordekho' ? 'Doctor Dekho' : 'NexEagle'} · {LANGS.find(l => l.id === d.lang)?.label}
            {d.seconds > 0 ? ` · ${secs(d.seconds)} · ${d.width}×${d.height}` : ''} · uploaded by {d.createdByName ?? 'someone'} {when(d.createdAt)}
          </p>
          {d.pieceTitle ? <p className="vd-small">For the planner piece: <Link to="/marketing/content">{d.pieceTitle}</Link></p> : <p className="vd-small vd-muted">Not linked to a planner piece; Claude can link it (video_link_piece).</p>}
        </div>
        {d.status === 'failed' && canEdit && <button className="hw-btn" onClick={() => act(() => videoService.retry(d.videoId))}><RefreshCw size={14} /> Try again</button>}
      </div>
      {d.error && <p className={d.status === 'failed' ? 'vd-alert' : 'vd-note'}><AlertCircle size={15} /> {d.error}</p>}
      {(d.must.length > 0 || d.should.length > 0) && (
        <section className="vd-card vd-checks" aria-label="Checks">
          {d.must.map(m => <p key={m} className="vd-badtext"><AlertCircle size={14} /> {m}</p>)}
          {d.should.map(m => <p key={m} className="vd-warntext"><AlertCircle size={14} /> {m}</p>)}
        </section>
      )}

      <div className="vd-two">
        <div className="vd-wide">
          <section className="vd-card" aria-label="Versions">
            <h2 className="vd-h2">Versions</h2>
            {byN.length === 0 ? <p className="vd-muted vd-small">{d.status === 'rendering' ? 'Rendering now; versions appear here as each shape is done.' : 'Nothing rendered yet.'}</p> : byN.map(n => (
              <div key={n} className="vd-version">
                <div className="vd-vhead">
                  <strong>Version {n}</strong>
                  {d.approvedVersion === n && <span className="vd-pill vd-ok">Approved by {d.approvedByName}</span>}
                  {canApprove && d.approvedVersion !== n && d.status !== 'rendering' && (
                    <button className="hw-btn hw-btn-primary" disabled={d.must.length > 0} title={d.must[0]} onClick={() => act(() => videoService.approve(d.videoId, n))}><CheckCircle2 size={14} /> Approve version {n}</button>
                  )}
                </div>
                <div className="vd-players">{d.versions.filter(v => v.n === n).map(v => <Player key={v.key} videoId={d.videoId} v={v} />)}</div>
              </div>
            ))}
            {(canEdit || canApprove) && byN.length > 0 && (
              <div className="vd-feedback">
                <label className="vd-field"><span>What to change (Claude reads this with the plan)</span>
                  <textarea rows={2} value={note} maxLength={1000} onChange={e => setNote(e.target.value)} placeholder="Cut the second retake; make the opening title shorter." />
                </label>
                <div><button className="hw-btn" disabled={!note.trim()} onClick={() => act(async () => { const r = await videoService.feedback(d.videoId, note.trim(), byN[0]); setNote(''); return r; })}>Ask for a change</button></div>
              </div>
            )}
            {d.feedback.length > 0 && (
              <ul className="vd-fblist">{d.feedback.map(f => <li key={f.at + f.text}><span className={f.done ? 'vd-muted' : ''}>{f.text}</span> <span className="vd-small vd-muted">— {f.by}{f.version ? ` on v${f.version}` : ''}, {when(f.at)}{f.done ? ' · done' : ''}</span></li>)}</ul>
            )}
          </section>
          <PlanSummary d={d} canEdit={canEdit} onSaved={setD} />
          <TextsEditor key={d.updatedAt} d={d} canEdit={canEdit} onSaved={setD} />
        </div>
        <section className="vd-card vd-side" aria-label="What was said">
          <h2 className="vd-h2">What was said</h2>
          {d.sentences.length === 0 ? <p className="vd-muted vd-small">{working ? 'Being written out…' : 'Nothing written out.'}</p> : (
            <ol className="vd-said">{d.sentences.map(s => <li key={s.from}><span className="vd-time">{s.from.toFixed(1)}</span> {s.text}</li>)}</ol>
          )}
        </section>
      </div>
    </>
  );
}

export default function VideosPage() {
  const [params, setParams] = useSearchParams();
  const id = params.get('id');
  return (
    <div className="hw-page vd-page">
      {id ? <DetailView id={id} back={() => setParams({})} /> : (
        <>
          <div className="vd-head">
            <div>
              <h1 className="vd-h1"><Film size={24} /> Videos</h1>
              <p className="hw-sub">Upload a recording; it is written out, Claude cuts it, every shape is rendered with captions, a person approves, and Compose posts it.</p>
            </div>
          </div>
          <ListView open={vid => setParams({ id: vid })} />
        </>
      )}
    </div>
  );
}

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Download, FileSpreadsheet, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { errorMessage, unclaimedService, type ImportResult } from './unclaimedService';
import '../healthWiki/healthWiki.css';
import './unclaimed.css';

// Many doctors at once from the field team's sheet: download the template, fill it in, upload. Every row is checked first (missing
// name or town, unknown specialty, days or hours not understood, the same doctor already at that clinic). Only the good rows are
// imported, as drafts to check and publish one by one.
export default function ImportPage() {
  const [file, setFile] = useState<File | null>(null);
  const [results, setResults] = useState<ImportResult[] | null>(null);
  const [ready, setReady] = useState(0);
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<number | null>(null);

  const template = async () => {
    try {
      const blob = await unclaimedService.template();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'unclaimed-doctors-template.xlsx';
      a.click();
      URL.revokeObjectURL(a.href);
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const run = async (commit: boolean) => {
    if (!file) return;
    setBusy(true);
    try {
      const r = await unclaimedService.importFile(file, commit);
      setResults(r.results);
      setReady(r.ready);
      if (commit) {
        setCreated(r.created ?? 0);
        toast.success(`${r.created ?? 0} doctors imported as drafts.`);
      }
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const bad = results?.filter((r) => !r.ok) ?? [];

  return (
    <div className="hw-page">
      <Link to="/doctors/unclaimed" className="hw-crumb"><ArrowLeft size={14} /> Unclaimed doctors</Link>
      <div className="hw-top">
        <div>
          <h1 className="hw-h1"><FileSpreadsheet size={22} /> Import from Excel</h1>
          <p className="hw-sub">Rows are checked before anything is saved. Good rows come in as drafts.</p>
        </div>
        <button type="button" className="hw-btn" onClick={template}><Download size={16} /> Download the template</button>
      </div>

      <div className="hw-panel" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <label className="ud-drop">
          <Upload size={20} /><br />{file ? file.name : 'Choose the filled-in template (.xlsx or .csv, up to 2 MB)'}
          <input type="file" accept=".xlsx,.csv" style={{ display: 'none' }} aria-label="Filled-in template"
            onChange={(e) => { setFile(e.target.files?.[0] ?? null); setResults(null); setCreated(null); }} />
        </label>
        <div className="hw-actions">
          <button type="button" className="hw-btn" disabled={!file || busy} onClick={() => run(false)}>{busy && !results ? 'Checking…' : 'Check the rows'}</button>
          {results && created === null && (
            <button type="button" className="hw-btn hw-btn-primary" disabled={busy || ready === 0} onClick={() => run(true)}>Import {ready} good rows</button>
          )}
        </div>

        {results && (
          <>
            <p className="hw-sub">{ready} of {results.length} rows are ready. {bad.length > 0 && `${bad.length} need fixing in the file.`}{created !== null && ` ${created} imported.`}</p>
            {bad.length > 0 && (
              <div className="hw-tbl">
                <table>
                  <thead><tr><th>Row</th><th>What to fix</th></tr></thead>
                  <tbody>{bad.map((r) => <tr key={r.row} className="hw-static"><td>{r.row}</td><td>{r.problems.join(' ')}</td></tr>)}</tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

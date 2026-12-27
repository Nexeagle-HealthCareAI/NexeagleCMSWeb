import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { leadsService, leadsError, type MetaResults } from './leadsService';
import { n, when } from './leadFormat';

// Leads → Channels → "Results back to ads" (MARKETING-36): whether the CMS tells Meta which of its ad leads became
// demos and customers, so the ads learn to find more hospitals and doctors like them. Google's own upload is set up in
// Google → Setup. Nothing about patients or health is ever sent.

export default function AdsResults() {
  const [m, setM] = useState<MetaResults | null>(null);
  const [canEdit, setCanEdit] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [crm, setCrm] = useState('');

  useEffect(() => {
    leadsService.metaResults().then(r => { setM(r.data); setCanEdit(r.canEdit); setCrm(r.data.crmDatasetId ?? ''); }).catch(e => setError(leadsError(e)));
  }, []);

  const act = async (job: () => Promise<{ data: MetaResults; message?: string }>) => {
    setBusy(true);
    try {
      const r = await job();
      setM(r.data);
      setCrm(r.data.crmDatasetId ?? '');
      toast.success(r.message ?? 'Saved.');
    } catch (e) {
      toast.error(leadsError(e));
    } finally {
      setBusy(false);
    }
  };

  if (error) return <section className="lp-card"><h2>Results back to ads</h2><p className="lp-error" role="alert">{error}</p></section>;
  if (!m) return null;
  const rows = (path: string) => m.rows.filter(r => r.path === path);

  return (
    <section className="lp-card" aria-label="Results back to ads">
      <h2>Results back to ads</h2>
      <p className="lp-muted">
        When a lead from a Meta ad books a demo or starts paying, the CMS can tell Meta, so the ads learn to find more hospitals and doctors like
        that one. Only Meta's click or lead id, hashed phone and email, the stage and, for Paying, the deal value are sent. Names, messages and
        anything about patients never are. Meta takes events up to 7 days old. Google's results are set up in <Link to="/google/setup">Google → Setup</Link>.
      </p>

      <div className="lp-two">
        <div className="lp-ads">
          <h3>Click-to-WhatsApp ads</h3>
          <p className="lp-muted">
            {n(m.whatsAppLeads)} leads came from an ad with Meta's click id. Sent as: Enquiry → LeadSubmitted, Demo booked → QualifiedLead, Paying → Purchase.
            Meta has no matching event for Live, so it isn't sent.
          </p>
          {!m.whatsAppConnected && <p className="lp-note">WhatsApp → Setup needs the account id and token first.</p>}
          <dl className="lp-dl">
            <dt>Dataset</dt><dd>{m.waDatasetId ?? 'not found yet'}</dd>
          </dl>
          {canEdit && (
            <div className="lp-row">
              {!m.waDatasetId && <button className="lp-btn" disabled={busy || !m.whatsAppConnected} onClick={() => act(leadsService.findWhatsAppDataset)}>Find the WhatsApp dataset</button>}
              <label className="lp-check"><input type="checkbox" checked={m.whatsAppOn} disabled={busy || !m.waDatasetId}
                onChange={e => act(() => leadsService.saveMetaResults({ whatsAppOn: e.target.checked }))} /> Send WhatsApp ad results</label>
            </div>
          )}
          <Results rows={rows('whatsapp')} />
        </div>

        <div className="lp-ads">
          <h3>Ads that open a Messenger or Instagram chat</h3>
          <p className="lp-muted">
            {n(m.chatLeads)} hospital and doctor leads have a Messenger or Instagram chat. They are sent like WhatsApp: LeadSubmitted, QualifiedLead and
            Purchase, with the chat's own Meta id. Meta credits them only when the chat came from an ad.
          </p>
          {m.chatDatasets.length === 0 ? <p className="lp-note">Facebook & Instagram → Setup has no NexEagle Page or Instagram account yet.</p> : (
            <dl className="lp-dl">
              {m.chatDatasets.map(d => <div key={`${d.channel}-${d.ownerId}`} style={{ display: 'contents' }}>
                <dt>{d.account} {d.channel === 'instagram' ? 'Instagram' : 'Page'}</dt><dd>{d.datasetId ?? 'not found yet'}</dd>
              </div>)}
            </dl>
          )}
          {canEdit && (
            <div className="lp-row">
              {m.chatDatasets.some(d => !d.datasetId) && <button className="lp-btn" disabled={busy} onClick={() => act(leadsService.findChatDatasets)}>Find the Page and Instagram datasets</button>}
              <label className="lp-check"><input type="checkbox" checked={m.chatsOn} disabled={busy || !m.chatDatasets.some(d => d.datasetId)}
                onChange={e => act(() => leadsService.saveMetaResults({ chatsOn: e.target.checked }))} /> Send chat ad results</label>
            </div>
          )}
          <Results rows={m.rows.filter(r => r.path === 'messenger' || r.path === 'instagram')} />
        </div>

        <div className="lp-ads">
          <h3>Facebook and Instagram lead forms</h3>
          <p className="lp-muted">
            {n(m.formLeads)} leads came from Meta lead forms{m.formAccounts.length ? ` (${m.formAccounts.join(', ')})` : ''}. Every stage is sent under its own
            name, so Meta's Conversion Leads goal can learn which forms bring demos. The CRM dataset id is in Meta Events Manager.
          </p>
          {canEdit ? (
            <div className="lp-form">
              <label>CRM dataset id
                <input value={crm} onChange={e => setCrm(e.target.value.replace(/\D/g, ''))} inputMode="numeric" />
              </label>
              <div className="lp-row">
                <button className="lp-btn" disabled={busy || crm === (m.crmDatasetId ?? '')} onClick={() => act(() => leadsService.saveMetaResults({ crmDatasetId: crm }))}>Save dataset id</button>
                <label className="lp-check"><input type="checkbox" checked={m.formsOn} disabled={busy || !m.crmDatasetId}
                  onChange={e => act(() => leadsService.saveMetaResults({ formsOn: e.target.checked }))} /> Send lead-form results</label>
              </div>
            </div>
          ) : <dl className="lp-dl"><dt>CRM dataset</dt><dd>{m.crmDatasetId ?? 'not entered'}</dd></dl>}
          <Results rows={rows('form')} />
        </div>
      </div>

      {(m.lastSentAt || m.lastError) && (
        <p className="lp-muted">
          {m.lastSentAt && <>Last sent {when(m.lastSentAt)}. </>}
          {m.lastError && <span className="lp-error-inline">Last problem{m.lastErrorAt ? ` (${when(m.lastErrorAt)})` : ''}: {m.lastError}</span>}
        </p>
      )}
      {m.errors.length > 0 && (
        <ul className="lp-ask-ex">
          {m.errors.map((e, i) => <li key={`${e.leadId}-${i}`}><Link to={`/marketing/leads/lead/${e.leadId}`}>{e.lead || 'Lead'}</Link> · {e.stage}: {e.error}</li>)}
        </ul>
      )}
    </section>
  );
}

function Results({ rows }: { rows: { stage: string; eventName: string; sent: number; failed: number; skipped: number }[] }) {
  if (rows.length === 0) return <p className="lp-muted">Nothing sent in the last 30 days.</p>;
  return (
    <table className="lp-table">
      <thead><tr><th>Stage</th><th>Sent as</th><th className="num">Sent</th><th className="num">Failed</th><th className="num">Too old</th></tr></thead>
      <tbody>{rows.map(r => (
        <tr key={r.stage}><td>{r.stage}</td><td>{r.eventName}</td><td className="num">{n(r.sent)}</td><td className="num">{n(r.failed)}</td><td className="num">{n(r.skipped)}</td></tr>
      ))}</tbody>
    </table>
  );
}

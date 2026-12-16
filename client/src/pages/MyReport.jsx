import { useEffect, useMemo, useState } from 'react';
import api, { errMsg } from '../api/client';
import { useToast } from '../components/Toast';
import Icon from '../components/Icon';
import { num, ymdLocal } from '../utils/format';

const EMPTY = {
  bhadramProducts: '', bhadramDetails: '', pendingEnquiries: '',
  paintersCalled: '', contractorsCalled: '',
  tokensExchanged: '', tokenAmount: '',
  registeredContractors: [],
  pointUpdates: '', pointDetails: '',
  referrals: [],
  googleReviews: '', remarks: '',
};

export const statusClass = (s) => `st-${String(s || 'Pending').toLowerCase().replace(/\s+/g, '-')}`;

export default function MyReport() {
  const toast = useToast();
  const [date, setDate] = useState(ymdLocal());
  const [meta, setMeta] = useState({ editableFrom: '', today: ymdLocal() });
  const [form, setForm] = useState(EMPTY);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [leads, setLeads] = useState([]);
  const [statuses, setStatuses] = useState([]);
  const [leadTab, setLeadTab] = useState('pending');

  // load report for the selected date
  useEffect(() => {
    api.get('/reports/mine', { params: { date } }).then(({ data }) => {
      setMeta({ editableFrom: data.editableFrom, today: data.today });
      const r = data.report;
      setSaved(Boolean(r));
      setForm(
        r
          ? {
              ...EMPTY,
              ...Object.fromEntries(Object.keys(EMPTY).map((k) => [k, r[k] ?? EMPTY[k]])),
              registeredContractors: r.registeredContractors || [],
              referrals: r.referrals || [],
            }
          : EMPTY
      );
    }).catch((e) => toast(errMsg(e), 'error'));
  }, [date, toast]);

  // load my leads
  const loadLeads = () => api.get('/leads').then((r) => setLeads(r.data));
  useEffect(() => {
    loadLeads();
    api.get('/leads/meta').then((r) => setStatuses(r.data.statuses));
  }, []);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const setRow = (list, i, k, v) => setForm((f) => ({ ...f, [list]: f[list].map((r, j) => (j === i ? { ...r, [k]: v } : r)) }));
  const addRow = (list, row) => setForm((f) => ({ ...f, [list]: [...f[list], row] }));
  const delRow = (list, i) => setForm((f) => ({ ...f, [list]: f[list].filter((_, j) => j !== i) }));

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.put('/reports/mine', { ...form, date });
      setSaved(true);
      toast('Daily report saved');
    } catch (e2) {
      toast(errMsg(e2), 'error');
    } finally {
      setBusy(false);
    }
  };

  const updateLead = async (lead, patch) => {
    try {
      const { data } = await api.patch(`/leads/${lead._id}/status`, patch);
      setLeads((ls) => ls.map((l) => (l._id === lead._id ? data : l)));
      if (patch.callStatus) toast(`${lead.name}: ${patch.callStatus}`);
    } catch (e) {
      toast(errMsg(e), 'error');
    }
  };

  const counts = useMemo(() => {
    const c = { total: leads.length, Pending: 0 };
    leads.forEach((l) => (c[l.callStatus] = (c[l.callStatus] || 0) + 1));
    c.called = c.total - c.Pending;
    return c;
  }, [leads]);

  const shownLeads = leads.filter((l) => (leadTab === 'pending' ? l.callStatus === 'Pending' : leadTab === 'called' ? l.callStatus !== 'Pending' : true));
  const locked = meta.editableFrom && date < meta.editableFrom;

  return (
    <div className="report-page">
      <div className="page-head">
        <div>
          <h2>Daily activity report</h2>
          <p className="muted">{saved ? '✔ Report saved for this date – you can still update it' : 'Not submitted yet for this date'}</p>
        </div>
        <label className="date-inline">
          <Icon name="calendar" />
          <input type="date" value={date} max={meta.today} onChange={(e) => e.target.value && setDate(e.target.value)} />
        </label>
      </div>

      {/* ---------- 1. Leads call status ---------- */}
      <section className="card glass">
        <div className="card-head">
          <h3><Icon name="phone" /> My leads – call status</h3>
          <div className="lead-counts">
            <span className="pill">{num(counts.total)} total</span>
            <span className="pill ok">{num(counts.Pending)} pending</span>
            <span className="pill good">{num(counts.called)} called</span>
            {counts.Converted > 0 && <span className="pill violet">{counts.Converted} converted</span>}
          </div>
        </div>

        <div className="seg" style={{ marginBottom: 12 }}>
          <button className={leadTab === 'pending' ? 'active' : ''} onClick={() => setLeadTab('pending')}>Pending ({counts.Pending})</button>
          <button className={leadTab === 'called' ? 'active' : ''} onClick={() => setLeadTab('called')}>Called ({counts.called})</button>
          <button className={leadTab === 'all' ? 'active' : ''} onClick={() => setLeadTab('all')}>All</button>
        </div>

        <div className="lead-list">
          {shownLeads.map((l) => (
            <div key={l._id} className={`lead-card ${statusClass(l.callStatus)}`}>
              <div className="lead-top">
                <div className="grow">
                  <div className="b">{l.name}</div>
                  <div className="muted small">{[l.place, l.details].filter(Boolean).join(' · ')}</div>
                </div>
                {l.phone && (
                  <a className="btn green sm call-btn" href={`tel:${l.phone}`}><Icon name="phone" size={16} /> {l.phone}</a>
                )}
              </div>
              <div className="lead-controls">
                <select value={l.callStatus} onChange={(e) => updateLead(l, { callStatus: e.target.value })} className={`status-select ${statusClass(l.callStatus)}`}>
                  {statuses.map((s) => <option key={s}>{s}</option>)}
                </select>
                {l.callStatus === 'Call Back' && (
                  <input type="date" value={l.followUpDate || ''} onChange={(e) => updateLead(l, { followUpDate: e.target.value })} title="Call back on" />
                )}
                <input
                  defaultValue={l.remarks || ''}
                  placeholder="Remarks (saved when you leave the box)"
                  onBlur={(e) => e.target.value !== (l.remarks || '') && updateLead(l, { remarks: e.target.value })}
                />
              </div>
            </div>
          ))}
          {!shownLeads.length && <div className="empty">{leads.length ? 'No leads in this tab' : 'No leads assigned to you yet'}</div>}
        </div>
      </section>

      {/* ---------- 2. Daily numbers ---------- */}
      <form onSubmit={save}>
        <fieldset disabled={locked} className="plain-fieldset">
          <div className="grid-2">
            <section className="card glass">
              <h3 className="sec-title">Bhadram products & enquiries</h3>
              <div className="form-grid">
                <label>Bhadram products introduced<input type="number" min="0" inputMode="numeric" value={form.bhadramProducts} onChange={set('bhadramProducts')} placeholder="0" /></label>
                <label>Pending enquiries<input type="number" min="0" inputMode="numeric" value={form.pendingEnquiries} onChange={set('pendingEnquiries')} placeholder="0" /></label>
              </div>
              <label className="mt">Products / customer details<textarea rows={2} value={form.bhadramDetails} onChange={set('bhadramDetails')} placeholder="Which products, to whom…" /></label>
            </section>

            <section className="card glass">
              <h3 className="sec-title">Painters / contractors called</h3>
              <div className="form-grid">
                <label>Painters called<input type="number" min="0" inputMode="numeric" value={form.paintersCalled} onChange={set('paintersCalled')} placeholder="0" /></label>
                <label>Contractors called<input type="number" min="0" inputMode="numeric" value={form.contractorsCalled} onChange={set('contractorsCalled')} placeholder="0" /></label>
              </div>
              <h3 className="sec-title mt">Token exchange</h3>
              <div className="form-grid">
                <label>Tokens exchanged<input type="number" min="0" inputMode="numeric" value={form.tokensExchanged} onChange={set('tokensExchanged')} placeholder="0" /></label>
                <label>Token amount (₹)<input type="number" min="0" inputMode="numeric" value={form.tokenAmount} onChange={set('tokenAmount')} placeholder="0" /></label>
              </div>
            </section>
          </div>

          <section className="card glass">
            <div className="card-head">
              <h3>Registered contractors / painters ({form.registeredContractors.length})</h3>
              <button type="button" className="btn ghost sm" onClick={() => addRow('registeredContractors', { type: 'Painter', name: '', phone: '', place: '' })}><Icon name="plus" /> Add</button>
            </div>
            {form.registeredContractors.map((r, i) => (
              <div key={i} className="row-inputs">
                <select value={r.type} onChange={(e) => setRow('registeredContractors', i, 'type', e.target.value)}>
                  <option>Painter</option>
                  <option>Contractor</option>
                </select>
                <input value={r.name} onChange={(e) => setRow('registeredContractors', i, 'name', e.target.value)} placeholder="Name" />
                <input value={r.phone} inputMode="tel" onChange={(e) => setRow('registeredContractors', i, 'phone', e.target.value)} placeholder="Phone" />
                <input value={r.place} onChange={(e) => setRow('registeredContractors', i, 'place', e.target.value)} placeholder="Place" />
                <button type="button" className="icon-btn danger" onClick={() => delRow('registeredContractors', i)} aria-label="Remove"><Icon name="trash" /></button>
              </div>
            ))}
            {!form.registeredContractors.length && <div className="empty small-empty">No registrations added</div>}
          </section>

          <section className="card glass">
            <div className="card-head">
              <h3>Referrals / leads collected ({form.referrals.length})</h3>
              <button type="button" className="btn ghost sm" onClick={() => addRow('referrals', { name: '', phone: '', place: '', note: '' })}><Icon name="plus" /> Add</button>
            </div>
            {form.referrals.map((r, i) => (
              <div key={i} className="row-inputs referral">
                <input value={r.name} onChange={(e) => setRow('referrals', i, 'name', e.target.value)} placeholder="Name" />
                <input value={r.phone} inputMode="tel" onChange={(e) => setRow('referrals', i, 'phone', e.target.value)} placeholder="Phone" />
                <input value={r.place} onChange={(e) => setRow('referrals', i, 'place', e.target.value)} placeholder="Place" />
                <input value={r.note} onChange={(e) => setRow('referrals', i, 'note', e.target.value)} placeholder="Requirement / note" />
                <button type="button" className="icon-btn danger" onClick={() => delRow('referrals', i)} aria-label="Remove"><Icon name="trash" /></button>
              </div>
            ))}
            {!form.referrals.length && <div className="empty small-empty">No referrals added</div>}
          </section>

          <div className="grid-2">
            <section className="card glass">
              <h3 className="sec-title">Point update</h3>
              <label>Point updates done<input type="number" min="0" inputMode="numeric" value={form.pointUpdates} onChange={set('pointUpdates')} placeholder="0" /></label>
              <label className="mt">Details<textarea rows={2} value={form.pointDetails} onChange={set('pointDetails')} placeholder="Whose points, how many…" /></label>
            </section>
            <section className="card glass">
              <h3 className="sec-title">Google reviews</h3>
              <label>Google reviews collected<input type="number" min="0" inputMode="numeric" value={form.googleReviews} onChange={set('googleReviews')} placeholder="0" /></label>
              <label className="mt">Other remarks<textarea rows={2} value={form.remarks} onChange={set('remarks')} placeholder="Anything else for today" /></label>
            </section>
          </div>

          {locked ? (
            <div className="error-box">Reports older than 7 days can't be changed. Contact admin.</div>
          ) : (
            <button className="btn primary block lg" disabled={busy}>{busy ? 'Saving…' : saved ? 'Update report' : 'Submit report'}</button>
          )}
        </fieldset>
      </form>
    </div>
  );
}
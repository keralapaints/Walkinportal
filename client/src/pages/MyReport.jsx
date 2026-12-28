import { useEffect, useMemo, useState } from 'react';
import api, { errMsg } from '../api/client';
import { useToast } from '../components/Toast';
import Icon from '../components/Icon';
import ReportDetail, { longDate } from '../components/ReportDetail';
import { inr, num, ymdLocal } from '../utils/format';

const EMPTY = {
  // business activities
  paintersCalled: '', contractorsCalled: '', builderVisits: '', newSites: '', siteVisits: '',
  customerWalkins: '', customerSiteVisits: '', quotationsGiven: '',
  // bhadram
  bhadramProducts: '', bhadramDetails: '', pendingEnquiries: '',
  // colourful kerala mission
  ckmSurveys: '', ckmQuotations: '', ckmOrders: '',
  // tokens
  tokensExchanged: '', tokenAmount: '',
  // business performance
  todaySale: '', googleReviews: '', complaintsResolved: '', pendingComplaints: '',
  // commercial
  discountGiven: '', painterCommissions: [],
  registeredContractors: [],
  pointUpdates: '', pointDetails: '',
  referrals: [],
  remarks: '',
};
const LISTS = ['registeredContractors', 'referrals', 'painterCommissions'];

/** report document -> form values */
function toForm(r) {
  if (!r) return EMPTY;
  const f = { ...EMPTY, ...Object.fromEntries(Object.keys(EMPTY).map((k) => [k, r[k] ?? EMPTY[k]])) };
  LISTS.forEach((k) => (f[k] = (r[k] || []).map((x) => ({ ...x }))));
  return f;
}

export const statusClass = (s) => `st-${String(s || 'Pending').toLowerCase().replace(/\s+/g, '-')}`;

/** Number input with label (and optional hint under it) */
function NumField({ label, value, onChange, hint, money }) {
  return (
    <label>
      {label}
      <input type="number" min="0" inputMode="numeric" value={value} onChange={onChange} placeholder={money ? '₹ 0' : '0'} />
      {hint && <small className="muted">{hint}</small>}
    </label>
  );
}

export default function MyReport() {
  const toast = useToast();
  const [date, setDate] = useState(ymdLocal());
  const [meta, setMeta] = useState({ editableFrom: '', today: ymdLocal() });
  const [form, setForm] = useState(EMPTY);
  const [report, setReport] = useState(null); // submitted report for this date (null = not submitted)
  const [editing, setEditing] = useState(false);
  const [walkins, setWalkins] = useState({ count: 0, sales: 0 }); // from the walk-in register
  const [busy, setBusy] = useState(false);
  const [leads, setLeads] = useState([]);
  const [statuses, setStatuses] = useState([]);
  const [leadTab, setLeadTab] = useState('pending');

  // load report for the selected date
  useEffect(() => {
    api.get('/reports/mine', { params: { date } }).then(({ data }) => {
      setMeta({ editableFrom: data.editableFrom, today: data.today });
      setReport(data.report);
      setEditing(false);
      setWalkins(data.walkins || { count: 0, sales: 0 });
      // new report: pre-fill walk-ins and sale from the walk-in register
      setForm(
        data.report
          ? toForm(data.report)
          : { ...EMPTY, customerWalkins: data.walkins?.count || '', todaySale: data.walkins?.sales || '' }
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
    if (!report && !window.confirm('Submit the report for ' + longDate(date) + '? You can only edit it after this.')) return;
    setBusy(true);
    try {
      // first time = submit (POST), after that = edit (PUT)
      const { data } = report ? await api.put('/reports/mine', { ...form, date }) : await api.post('/reports/mine', { ...form, date });
      setReport(data.report);
      setForm(toForm(data.report));
      setEditing(false);
      toast(data.message);
      window.scrollTo({ top: 0, behavior: 'smooth' });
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

  const commissionTotal = form.painterCommissions.reduce((t, c) => t + (Number(c.amount) || 0), 0);
  const shownLeads = leads.filter((l) => (leadTab === 'pending' ? l.callStatus === 'Pending' : leadTab === 'called' ? l.callStatus !== 'Pending' : true));
  const locked = meta.editableFrom && date < meta.editableFrom;
  const showForm = !report || editing;
  const cancelEdit = () => {
    setForm(toForm(report));
    setEditing(false);
  };

  return (
    <div className="report-page">
      <div className="page-head">
        <div>
          <h2>Daily activity report</h2>
          <p className="muted">
            {longDate(date)} ·{' '}
            {report ? (editing ? 'Editing submitted report' : <span className="ok-text">✔ Submitted</span>) : 'Not submitted yet'}
          </p>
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

      {/* ---------- 2. Submitted report (read-only) ---------- */}
      {!showForm && (
        <section className="card glass">
          <div className="card-head">
            <h3><Icon name="clipboard" /> Report for {longDate(date)}</h3>
            {!locked && (
              <button className="btn primary sm" onClick={() => setEditing(true)}><Icon name="edit" /> Edit report</button>
            )}
          </div>
          <ReportDetail report={report} />
          {locked && <p className="muted small" style={{ marginTop: 12 }}>Reports older than 7 days can't be edited.</p>}
        </section>
      )}

      {/* ---------- 3. Form (new report, or editing) ---------- */}
      {showForm && (
      <form onSubmit={save}>
        <fieldset disabled={locked} className="plain-fieldset">

          <section className="card glass">
            <h3 className="sec-title">📈 Business activities</h3>
            <div className="form-grid four">
              <NumField label="Painter follow-up" value={form.paintersCalled} onChange={set('paintersCalled')} />
              <NumField label="Contractors called" value={form.contractorsCalled} onChange={set('contractorsCalled')} />
              <NumField label="Builder / contractor / architect visits" value={form.builderVisits} onChange={set('builderVisits')} />
              <NumField label="New sites identified" value={form.newSites} onChange={set('newSites')} />
              <NumField label="Site visits completed" value={form.siteVisits} onChange={set('siteVisits')} />
              <NumField label="Customer walk-ins" value={form.customerWalkins} onChange={set('customerWalkins')} hint={`Walk-in register: ${num(walkins.count)}`} />
              <NumField label="Direct customer site visits" value={form.customerSiteVisits} onChange={set('customerSiteVisits')} />
              <NumField label="Quotations given" value={form.quotationsGiven} onChange={set('quotationsGiven')} />
            </div>
          </section>

          <div className="grid-2">
            <section className="card glass">
              <h3 className="sec-title">🌈 Colourful Kerala Mission</h3>
              <div className="form-grid three">
                <NumField label="Site surveys" value={form.ckmSurveys} onChange={set('ckmSurveys')} />
                <NumField label="Quotations given" value={form.ckmQuotations} onChange={set('ckmQuotations')} />
                <NumField label="Orders confirmed" value={form.ckmOrders} onChange={set('ckmOrders')} />
              </div>
            </section>

            <section className="card glass">
              <h3 className="sec-title">💰 Business performance</h3>
              <div className="form-grid">
                <NumField label="Today's sale (₹)" money value={form.todaySale} onChange={set('todaySale')} hint={`Walk-in register bills: ${inr(walkins.sales)}`} />
                <NumField label="Google reviews" value={form.googleReviews} onChange={set('googleReviews')} />
                <NumField label="Complaints resolved" value={form.complaintsResolved} onChange={set('complaintsResolved')} />
                <NumField label="Pending complaints" value={form.pendingComplaints} onChange={set('pendingComplaints')} />
              </div>
            </section>
          </div>

          <section className="card glass">
            <div className="card-head">
              <h3>🎁 Commercial</h3>
              <button type="button" className="btn ghost sm" onClick={() => addRow('painterCommissions', { painter: '', billNo: '', amount: '' })}><Icon name="plus" /> Add commission</button>
            </div>
            <div className="form-grid">
              <NumField label="Total discount given (₹)" money value={form.discountGiven} onChange={set('discountGiven')} />
            </div>
            <div className="field-label mt">Painter commission – amount & bill no {commissionTotal > 0 && <span className="pill good" style={{ marginLeft: 6 }}>Total {inr(commissionTotal)}</span>}</div>
            {form.painterCommissions.map((c, i) => (
              <div key={i} className="row-inputs commission">
                <input value={c.painter} onChange={(e) => setRow('painterCommissions', i, 'painter', e.target.value)} placeholder="Painter name" />
                <input value={c.billNo} onChange={(e) => setRow('painterCommissions', i, 'billNo', e.target.value)} placeholder="Bill no" />
                <input type="number" min="0" inputMode="numeric" value={c.amount} onChange={(e) => setRow('painterCommissions', i, 'amount', e.target.value)} placeholder="Amount ₹" />
                <button type="button" className="icon-btn danger" onClick={() => delRow('painterCommissions', i)} aria-label="Remove"><Icon name="trash" /></button>
              </div>
            ))}
            {!form.painterCommissions.length && <div className="empty small-empty">No painter commission today</div>}
          </section>

          <div className="grid-2">
            <section className="card glass">
              <h3 className="sec-title">Bhadram products & enquiries</h3>
              <div className="form-grid">
                <NumField label="Bhadram products introduced" value={form.bhadramProducts} onChange={set('bhadramProducts')} />
                <NumField label="Pending enquiries" value={form.pendingEnquiries} onChange={set('pendingEnquiries')} />
              </div>
              <label className="mt">Products / customer details<textarea rows={2} value={form.bhadramDetails} onChange={set('bhadramDetails')} placeholder="Which products, to whom…" /></label>
            </section>

            <section className="card glass">
              <h3 className="sec-title">Token exchange</h3>
              <div className="form-grid">
                <NumField label="Tokens exchanged" value={form.tokensExchanged} onChange={set('tokensExchanged')} />
                <NumField label="Token amount (₹)" money value={form.tokenAmount} onChange={set('tokenAmount')} />
              </div>
            </section>
          </div>

          <section className="card glass">
            <div className="card-head">
              <h3>New painters / contractors added ({form.registeredContractors.length})</h3>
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
            {!form.registeredContractors.length && <div className="empty small-empty">No new painters or contractors added</div>}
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
              <NumField label="Point updates done" value={form.pointUpdates} onChange={set('pointUpdates')} />
              <label className="mt">Details<textarea rows={2} value={form.pointDetails} onChange={set('pointDetails')} placeholder="Whose points, how many…" /></label>
            </section>
            <section className="card glass">
              <h3 className="sec-title">Other remarks</h3>
              <label>Remarks<textarea rows={4} value={form.remarks} onChange={set('remarks')} placeholder="Anything else for today" /></label>
            </section>
          </div>

          {locked ? (
            <div className="error-box">Reports older than 7 days can't be submitted or changed. Contact admin.</div>
          ) : (
            <div className="form-actions">
              {editing && <button type="button" className="btn ghost lg" onClick={cancelEdit}>Cancel</button>}
              <button className="btn primary lg grow" disabled={busy}>
                {busy ? 'Saving…' : editing ? 'Save changes' : 'Submit report'}
              </button>
            </div>
          )}
        </fieldset>
      </form>
      )}
    </div>
  );
}
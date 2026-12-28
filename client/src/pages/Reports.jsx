import { useEffect, useRef, useState } from 'react';
import api, { downloadFile, errMsg } from '../api/client';
import { useToast } from '../components/Toast';
import Icon from '../components/Icon';
import StatCard from '../components/StatCard';
import ReportDetail, { longDate } from '../components/ReportDetail';
import { dShort, inr, inrShort, num } from '../utils/format';

const RANGES = [
  { key: 'today', label: 'Today' },
  { key: 'yesterday', label: 'Yesterday' },
  { key: '7d', label: 'Last 7 days' },
  { key: '30d', label: 'Last 30 days' },
  { key: 'this_month', label: 'This month' },
  { key: 'custom', label: 'Custom' },
];

export default function Reports() {
  const toast = useToast();
  const [f, setF] = useState({ range: '7d', from: '', to: '', user: '' });
  const [users, setUsers] = useState([]);
  const [sum, setSum] = useState(null);
  const [list, setList] = useState([]);
  const [open, setOpen] = useState(null);
  const listRef = useRef(null);

  const params = { range: f.range, user: f.user || undefined, ...(f.range === 'custom' ? { from: f.from, to: f.to } : {}) };

  useEffect(() => {
    api.get('/reports/users').then((r) => setUsers(r.data));
  }, []);

  useEffect(() => {
    if (f.range === 'custom' && (!f.from || !f.to)) return;
    Promise.all([api.get('/reports/summary', { params }), api.get('/reports', { params })])
      .then(([s, l]) => {
        setSum(s.data);
        setList(l.data);
        // when one user is selected, open their latest report automatically
        setOpen(f.user && l.data.length ? l.data[0]._id : null);
      })
      .catch((e) => toast(errMsg(e), 'error'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [f]);

  const exportCsv = () =>
    downloadFile('/reports/export', params, `daily-reports-${new Date().toISOString().slice(0, 10)}.csv`).catch((e) => toast(errMsg(e), 'error'));

  const t = sum?.totals || {};

  return (
    <div>
      <div className="page-head">
        <div>
          <h2>Daily activity reports</h2>
          <p className="muted">{sum ? `${dShort(sum.range.from)} – ${dShort(sum.range.to)} · ${sum.rows.length} user(s)` : 'Loading…'}</p>
        </div>
        <button className="btn ghost sm" onClick={exportCsv}><Icon name="download" /> Export CSV</button>
      </div>

      <div className="filterbar glass">
        <div className="chips">
          {RANGES.map((r) => (
            <button key={r.key} className={`chip ${f.range === r.key ? 'active' : ''}`} onClick={() => setF({ ...f, range: r.key })}>{r.label}</button>
          ))}
        </div>
        <div className="filter-row">
          {f.range === 'custom' && (
            <div className="date-pair">
              <Icon name="calendar" />
              <input type="date" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} />
              <span>to</span>
              <input type="date" value={f.to} min={f.from} onChange={(e) => setF({ ...f, to: e.target.value })} />
            </div>
          )}
          <select value={f.user} onChange={(e) => setF({ ...f, user: e.target.value })}>
            <option value="">All report users</option>
            {users.map((u) => <option key={u._id} value={u._id}>{u.name}{u.outlet ? ` · ${u.outlet.name}` : ''}</option>)}
          </select>
        </div>
      </div>

      {sum && !sum.rows.length && (
        <div className="info-box" style={{ marginBottom: 16 }}>
          No users have the Daily Report enabled. Go to <b>Users</b> → edit a user → tick <b>Daily activity report</b>.
        </div>
      )}

      {sum && (
        <div className="stats">
          <StatCard icon="rupee" tone="green" label="Total sales" value={inrShort(t.todaySale)} sub={`${inrShort(t.discountGiven)} discount · ${inrShort(t.painterCommission)} painter commission`} />
          <StatCard icon="phone" label="Leads called" value={`${num(t.leadsCalled)}/${num(t.leadsTotal)}`} sub="All assigned leads (current status)" />
          <StatCard icon="users" tone="cyan" label="Painter follow-up" value={num(t.paintersCalled)} sub={`${num(t.registeredContractors)} new painters / contractors · ${num(t.builderVisits)} builder visits`} />
          <StatCard icon="store" tone="violet" label="Site visits" value={num((t.siteVisits || 0) + (t.customerSiteVisits || 0))} sub={`${num(t.newSites)} new sites · ${num(t.quotationsGiven)} quotations`} />
          <StatCard icon="check" tone="pink" label="Colourful Kerala orders" value={num(t.ckmOrders)} sub={`${num(t.ckmSurveys)} surveys · ${num(t.ckmQuotations)} quotations`} />
          <StatCard icon="star" tone="gold" label="Google reviews" value={num(t.googleReviews)} sub={`${num(t.complaintsResolved)} complaints resolved · ${num(t.pendingComplaints)} pending`} />
        </div>
      )}

      {sum && sum.rows.length > 0 && (
        <section className="card glass">
          <div className="card-head">
            <h3>User-wise summary</h3>
            <span className="muted small">Click a user to see only their reports</span>
          </div>
          <div className="us-list">
            {sum.rows.map((r) => {
              const pct = r.leads.total ? Math.round((r.leads.called / r.leads.total) * 100) : 0;
              return (
                <button
                  key={r.userId}
                  className={`us-card ${f.user === String(r.userId) ? 'active' : ''}`}
                  onClick={() => {
                    setF({ ...f, user: r.userId });
                    setTimeout(() => listRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 350);
                  }}
                >
                  <div className="us-head">
                    <div className="avatar sm">{r.name?.[0]}</div>
                    <div className="grow">
                      <div className="b">{r.name}</div>
                      <div className="muted small">{r.outlet || '—'}{r.lastDate ? ` · last report ${dShort(r.lastDate)}` : ' · no report yet'}</div>
                    </div>
                    <span className={`pill ${r.days ? 'good' : 'low'}`}>{r.days} day{r.days === 1 ? '' : 's'} reported</span>
                  </div>

                       <div className="us-metrics twelve">
                    <Metric icon="phone" tone="indigo" label="Leads called" value={`${r.leads.called}/${r.leads.total}`} sub={`${r.leads.Pending || 0} pending`} bar={pct} />
                    <Metric icon="rupee" tone="green" label="Sales" value={inrShort(r.todaySale)} sub={`${inrShort(r.discountGiven)} discount · ${inrShort(r.painterCommission)} commission`} />
                    <Metric icon="users" tone="cyan" label="Painter follow-up" value={num(r.paintersCalled)} sub={`${num(r.registeredContractors)} new added`} />
                    <Metric icon="briefcase" tone="violet" label="Builder / architect visits" value={num(r.builderVisits)} sub={`${num(r.contractorsCalled)} contractors called`} />
                    <Metric icon="store" tone="cyan" label="Site visits" value={num(r.siteVisits)} sub={`${num(r.customerSiteVisits)} direct customer visits`} />
                    <Metric icon="plus" tone="indigo" label="New sites" value={num(r.newSites)} sub="identified" />
                    <Metric icon="walk" tone="cyan" label="Customer walk-ins" value={num(r.customerWalkins)} sub="as reported" />
                    <Metric icon="clipboard" tone="pink" label="Quotations" value={num(r.quotationsGiven)} sub={`${num(r.referrals)} referrals collected`} />
                    <Metric icon="check" tone="pink" label="Colourful Kerala" value={num(r.ckmOrders)} sub={`orders · ${num(r.ckmSurveys)} surveys · ${num(r.ckmQuotations)} quotes`} />
                    <Metric icon="tag" tone="violet" label="Bhadram" value={num(r.bhadramProducts)} sub={`${num(r.pendingEnquiries)} enquiries pending`} />
                    <Metric icon="rupee" tone="gold" label="Tokens" value={num(r.tokensExchanged)} sub={inr(r.tokenAmount)} />
                    <Metric icon="star" tone="gold" label="Google reviews" value={num(r.googleReviews)} sub={`${num(r.complaintsResolved)} resolved · ${num(r.pendingComplaints)} complaints pending`} />
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      <section className="card glass" ref={listRef}>
        <div className="card-head">
          <h3>Daily reports ({list.length}){f.user && list[0] ? ` · ${list[0].user?.name}` : ''}</h3>
          {f.user && <button className="btn ghost sm" onClick={() => setF({ ...f, user: '' })}><Icon name="x" /> All users</button>}
        </div>
        <div className="report-list">
          {list.map((r) => (
            <div key={r._id} className={`report-item ${open === r._id ? 'open' : ''}`}>
              <button className="report-head" onClick={() => setOpen(open === r._id ? null : r._id)}>
                <div className="avatar sm">{r.user?.name?.[0]}</div>
                <div className="grow">
                  <b>{r.user?.name}</b>
                  <div className="muted small">{longDate(r.date)}{r.outlet ? ` · ${r.outlet.name}` : ''}</div>
                </div>
                   <div className="report-chips">
                  <span className="pill good">{inrShort(r.todaySale)}</span>
                  <span className="pill">Walk-ins {r.customerWalkins || 0}</span>
                  <span className="pill gold">★ {r.googleReviews}</span>
                </div>
                <span className={`chev ${open === r._id ? 'up' : ''}`}>⌄</span>
              </button>
              {open === r._id && (
                <div className="report-body">
                  <ReportDetail report={r} />
                </div>
              )}
            </div>
          ))}
          {!list.length && <div className="empty">No reports submitted in this period</div>}
        </div>
      </section>
    </div>
  );
}

function Metric({ icon, tone, label, value, sub, bar }) {
  return (
    <div className={`us-metric tone-${tone}`}>
      <div className="us-metric-top">
        <span className="us-metric-icon"><Icon name={icon} size={15} /></span>
        <span className="us-metric-label">{label}</span>
      </div>
      <div className="us-metric-value">{value}</div>
      {bar !== undefined && <div className="us-bar"><span style={{ width: `${bar}%` }} /></div>}
      {sub && <div className="us-metric-sub">{sub}</div>}
    </div>
  );
}
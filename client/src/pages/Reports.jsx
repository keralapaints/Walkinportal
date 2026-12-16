import { useEffect, useState } from 'react';
import api, { downloadFile, errMsg } from '../api/client';
import { useToast } from '../components/Toast';
import Icon from '../components/Icon';
import StatCard from '../components/StatCard';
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
          <StatCard icon="phone" label="Leads called" value={`${num(t.leadsCalled)}/${num(t.leadsTotal)}`} sub="All assigned leads (current status)" />
          <StatCard icon="tag" tone="violet" label="Bhadram introduced" value={num(t.bhadramProducts)} sub={`${num(t.pendingEnquiries)} pending enquiries`} />
          <StatCard icon="users" tone="cyan" label="Painters / contractors called" value={num((t.paintersCalled || 0) + (t.contractorsCalled || 0))} sub={`${num(t.paintersCalled)} painters · ${num(t.contractorsCalled)} contractors`} />
          <StatCard icon="rupee" tone="pink" label="Tokens exchanged" value={num(t.tokensExchanged)} sub={`${inrShort(t.tokenAmount)} token amount`} />
          <StatCard icon="user" tone="green" label="Contractors registered" value={num(t.registeredContractors)} sub={`${num(t.pointUpdates)} point updates`} />
          <StatCard icon="star" tone="gold" label="Google reviews" value={num(t.googleReviews)} sub={`${num(t.referrals)} referrals / leads`} />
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
                  onClick={() => setF({ ...f, user: r.userId })}
                >
                  <div className="us-head">
                    <div className="avatar sm">{r.name?.[0]}</div>
                    <div className="grow">
                      <div className="b">{r.name}</div>
                      <div className="muted small">{r.outlet || '—'}{r.lastDate ? ` · last report ${dShort(r.lastDate)}` : ' · no report yet'}</div>
                    </div>
                    <span className={`pill ${r.days ? 'good' : 'low'}`}>{r.days} day{r.days === 1 ? '' : 's'} reported</span>
                  </div>

                  <div className="us-metrics">
                    <Metric icon="phone" tone="indigo" label="Leads called" value={`${r.leads.called}/${r.leads.total}`} sub={`${r.leads.Pending || 0} pending`} bar={pct} />
                    <Metric icon="tag" tone="violet" label="Bhadram" value={num(r.bhadramProducts)} sub={`${num(r.pendingEnquiries)} enquiries pending`} />
                    <Metric icon="users" tone="cyan" label="Painters" value={num(r.paintersCalled)} sub="called" />
                    <Metric icon="store" tone="cyan" label="Contractors" value={num(r.contractorsCalled)} sub="called" />
                    <Metric icon="rupee" tone="pink" label="Tokens" value={num(r.tokensExchanged)} sub={inr(r.tokenAmount)} />
                    <Metric icon="user" tone="green" label="Registered" value={num(r.registeredContractors)} sub={`${num(r.pointUpdates)} point updates`} />
                    <Metric icon="list" tone="indigo" label="Referrals" value={num(r.referrals)} sub="leads collected" />
                    <Metric icon="star" tone="gold" label="Google reviews" value={num(r.googleReviews)} sub="collected" />
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      <section className="card glass">
        <div className="card-head">
          <h3>Daily reports ({list.length})</h3>
          {f.user && <button className="btn ghost sm" onClick={() => setF({ ...f, user: '' })}><Icon name="x" /> All users</button>}
        </div>
        <div className="report-list">
          {list.map((r) => (
            <div key={r._id} className={`report-item ${open === r._id ? 'open' : ''}`}>
              <button className="report-head" onClick={() => setOpen(open === r._id ? null : r._id)}>
                <div className="grow">
                  <b>{r.user?.name}</b> <span className="muted small">· {dShort(r.date)}{r.outlet ? ` · ${r.outlet.name}` : ''}</span>
                </div>
                <div className="report-chips">
                  <span className="pill">Bhadram {r.bhadramProducts}</span>
                  <span className="pill">Tokens {r.tokensExchanged}</span>
                  <span className="pill gold">★ {r.googleReviews}</span>
                </div>
              </button>
              {open === r._id && (
                <div className="report-body">
                  <div className="kpi-grid">
                    <Kpi label="Bhadram products" v={r.bhadramProducts} />
                    <Kpi label="Pending enquiries" v={r.pendingEnquiries} />
                    <Kpi label="Painters called" v={r.paintersCalled} />
                    <Kpi label="Contractors called" v={r.contractorsCalled} />
                    <Kpi label="Tokens exchanged" v={r.tokensExchanged} />
                    <Kpi label="Token amount" v={inr(r.tokenAmount)} />
                    <Kpi label="Point updates" v={r.pointUpdates} />
                    <Kpi label="Google reviews" v={r.googleReviews} />
                  </div>
                  {r.bhadramDetails && <p><span className="muted">Bhadram details:</span> {r.bhadramDetails}</p>}
                  {r.pointDetails && <p><span className="muted">Point details:</span> {r.pointDetails}</p>}
                  {r.registeredContractors?.length > 0 && (
                    <>
                      <div className="sub-title">Registered contractors / painters</div>
                      <ul className="plain-list">
                        {r.registeredContractors.map((c, i) => (
                          <li key={i}><span className="pill tiny">{c.type}</span> <b>{c.name}</b> {c.phone && <a href={`tel:${c.phone}`}>{c.phone}</a>} {c.place && <span className="muted">· {c.place}</span>}</li>
                        ))}
                      </ul>
                    </>
                  )}
                  {r.referrals?.length > 0 && (
                    <>
                      <div className="sub-title">Referrals / leads</div>
                      <ul className="plain-list">
                        {r.referrals.map((c, i) => (
                          <li key={i}><b>{c.name}</b> {c.phone && <a href={`tel:${c.phone}`}>{c.phone}</a>} {c.place && <span className="muted">· {c.place}</span>} {c.note && <span className="muted">– {c.note}</span>}</li>
                        ))}
                      </ul>
                    </>
                  )}
                  {r.remarks && <p><span className="muted">Remarks:</span> {r.remarks}</p>}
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

function Kpi({ label, v }) {
  return (
    <div className="kpi">
      <b>{typeof v === 'number' ? num(v) : v}</b>
      <span>{label}</span>
    </div>
  );
}
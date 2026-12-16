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
            <span className="muted small d-only">Click a user to see only their reports</span>
          </div>
          <div className="table-wrap d-only">
            <table className="table report-table">
              <thead>
                <tr>
                  <th>User</th><th className="r">Days</th><th className="r">Leads called</th><th className="r">Pending</th>
                  <th className="r">Bhadram</th><th className="r">Enquiries</th><th className="r">Painters</th><th className="r">Contractors</th>
                  <th className="r">Tokens</th><th className="r">Token ₹</th><th className="r">Registered</th><th className="r">Points</th>
                  <th className="r">Referrals</th><th className="r">Reviews</th>
                </tr>
              </thead>
              <tbody>
                {sum.rows.map((r) => (
                  <tr key={r.userId} className="clickable" onClick={() => setF({ ...f, user: r.userId })}>
                    <td><b>{r.name}</b><div className="muted small">{r.outlet || '—'}{r.lastDate ? ` · last ${dShort(r.lastDate)}` : ''}</div></td>
                    <td className="r">{r.days ? r.days : <span className="pill low">0</span>}</td>
                    <td className="r">{r.leads.called}/{r.leads.total}</td>
                    <td className="r">{r.leads.Pending || 0}</td>
                    <td className="r">{num(r.bhadramProducts)}</td>
                    <td className="r">{num(r.pendingEnquiries)}</td>
                    <td className="r">{num(r.paintersCalled)}</td>
                    <td className="r">{num(r.contractorsCalled)}</td>
                    <td className="r">{num(r.tokensExchanged)}</td>
                    <td className="r">{inrShort(r.tokenAmount)}</td>
                    <td className="r">{num(r.registeredContractors)}</td>
                    <td className="r">{num(r.pointUpdates)}</td>
                    <td className="r">{num(r.referrals)}</td>
                    <td className="r b">{num(r.googleReviews)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="m-list m-only">
            {sum.rows.map((r) => (
              <button key={r.userId} className="m-card" onClick={() => setF({ ...f, user: r.userId })}>
                <div className="m-card-top">
                  <span className="m-title">{r.name}</span>
                  <span className={`pill ${r.days ? 'good' : 'low'}`}>{r.days} day(s)</span>
                </div>
                <div className="muted small">{r.outlet || '—'}</div>
                <div className="kpi-grid">
                  <Kpi label="Leads called" v={`${r.leads.called}/${r.leads.total}`} />
                  <Kpi label="Bhadram" v={r.bhadramProducts} />
                  <Kpi label="Enquiries" v={r.pendingEnquiries} />
                  <Kpi label="Painters" v={r.paintersCalled} />
                  <Kpi label="Contractors" v={r.contractorsCalled} />
                  <Kpi label="Tokens" v={`${r.tokensExchanged} · ${inrShort(r.tokenAmount)}`} />
                  <Kpi label="Registered" v={r.registeredContractors} />
                  <Kpi label="Points" v={r.pointUpdates} />
                  <Kpi label="Referrals" v={r.referrals} />
                  <Kpi label="Reviews" v={r.googleReviews} />
                </div>
              </button>
            ))}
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

function Kpi({ label, v }) {
  return (
    <div className="kpi">
      <b>{typeof v === 'number' ? num(v) : v}</b>
      <span>{label}</span>
    </div>
  );
}
import { useEffect, useRef, useState } from 'react';
import api, { downloadFile, errMsg } from '../api/client';
import { useToast } from '../components/Toast';
import Icon from '../components/Icon';
import StatCard from '../components/StatCard';
import BdmDetail from '../components/BdmDetail';
import { longDate } from '../components/ReportDetail';
import { dShort, inrShort, num } from '../utils/format';
import { pct, ROLE_LABEL } from '../utils/bdmFields';

const RANGES = [
  { key: 'today', label: 'Today' },
  { key: 'yesterday', label: 'Yesterday' },
  { key: '7d', label: 'Last 7 days' },
  { key: '30d', label: 'Last 30 days' },
  { key: 'this_month', label: 'This month' },
  { key: 'custom', label: 'Custom' },
];

const ROLE_TABS = [
  { key: '', label: 'All' },
  { key: 'bdm', label: 'BDM' },
  { key: 'asm', label: 'ASM' },
];

const time = (d) => (d ? new Intl.DateTimeFormat('en-IN', { hour: '2-digit', minute: '2-digit' }).format(new Date(d)) : '');

/** Admin: BDM / ASM morning commitments vs evening reports */
export default function BdmReports() {
  const toast = useToast();
  const [f, setF] = useState({ range: '7d', from: '', to: '', user: '', role: '' });
  const [users, setUsers] = useState([]);
  const [sum, setSum] = useState(null);
  const [list, setList] = useState([]);
  const [open, setOpen] = useState(null);
  const listRef = useRef(null);

  const params = {
    range: f.range,
    user: f.user || undefined,
    role: f.role || undefined,
    ...(f.range === 'custom' ? { from: f.from, to: f.to } : {}),
  };

  useEffect(() => {
    api.get('/bdm/users').then((r) => setUsers(r.data));
  }, []);

  useEffect(() => {
    if (f.range === 'custom' && (!f.from || !f.to)) return;
    Promise.all([api.get('/bdm/summary', { params }), api.get('/bdm', { params })])
      .then(([s, l]) => {
        setSum(s.data);
        setList(l.data);
        setOpen(f.user && l.data.length ? l.data[0]._id : null);
      })
      .catch((e) => toast(errMsg(e), 'error'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [f]);

  const exportCsv = () =>
    downloadFile('/bdm/export', params, `bdm-asm-reports-${new Date().toISOString().slice(0, 10)}.csv`).catch((e) => toast(errMsg(e), 'error'));

  const t = sum?.totals || {};
  const days = sum?.range.days || 0;
  const shownUsers = users.filter((u) => !f.role || u.role === f.role);

  return (
    <div>
      <div className="page-head">
        <div>
          <h2>BDM / ASM reports</h2>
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
          <div className="seg role-seg">
            {ROLE_TABS.map((r) => (
              <button key={r.key} className={f.role === r.key ? 'active' : ''} onClick={() => setF({ ...f, role: r.key, user: '' })}>{r.label}</button>
            ))}
          </div>
          <select value={f.user} onChange={(e) => setF({ ...f, user: e.target.value })}>
            <option value="">{f.role ? `All ${ROLE_LABEL[f.role]}s` : 'All BDMs & ASMs'}</option>
            {shownUsers.map((u) => <option key={u._id} value={u._id}>{u.name} · {ROLE_LABEL[u.role]}</option>)}
          </select>
        </div>
      </div>

      {sum && !sum.rows.length && (
        <div className="info-box" style={{ marginBottom: 16 }}>
          No {f.role ? ROLE_LABEL[f.role] : 'BDM or ASM'} users yet. Go to <b>Users</b> → <b>Add user</b> → Role <b>BDM</b> or <b>ASM</b>.
        </div>
      )}

      {sum && sum.rows.length > 0 && (
        <div className="stats">
          <StatCard icon="store" label="Sites visited" value={`${num(t.totalSitesVisited)}/${num(t.totalSitesPlanned)}`} sub={achieved(t.totalSitesVisited, t.totalSitesPlanned)} />
          <StatCard icon="plus" tone="cyan" label="New sites generated" value={num(t.newSitesGenerated)} sub={`${num(t.newSitesPlanned)} planned`} />
          <StatCard icon="users" tone="violet" label="Builders / architects · dealers / painters" value={`${num(t.buildersArchitectsVisited)} · ${num(t.dealersPaintersVisited)}`} sub={`${num(t.buildersArchitectsPlanned)} · ${num(t.dealersPaintersPlanned)} planned`} />
          <StatCard icon="clipboard" tone="pink" label="Quotations given" value={num(t.quotationsGiven)} sub={`${num(t.quotationsFollowedUp)} followed up`} />
          <StatCard icon="check" tone="green" label="Orders confirmed" value={num(t.ordersConfirmed)} sub={`${num(t.invoicesGenerated)} invoices · ${num(t.pendingLeads)} leads pending`} />
          <StatCard icon="rupee" tone="gold" label="Business generated" value={inrShort(t.totalBusinessGenerated)} sub={`of ${inrShort(t.expectedSalesValue)} expected · ${achieved(t.totalBusinessGenerated, t.expectedSalesValue)}`} />
        </div>
      )}

      {sum && sum.rows.length > 0 && (
        <section className="card glass">
          <div className="card-head">
            <h3>User-wise summary</h3>
            <span className="muted small">Click a person to see their daily reports</span>
          </div>
          <div className="us-list">
            {sum.rows.map((r) => (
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
                    <div className="b">{r.name} <span className={`pill tiny role-${r.role}`}>{ROLE_LABEL[r.role]}</span></div>
                    <div className="muted small">{r.lastDate ? `Last report ${dShort(r.lastDate)}` : 'No report yet'}</div>
                  </div>
                  <span className={`pill ${r.morningDays >= days ? 'good' : r.morningDays ? 'ok' : 'low'}`}><Icon name="sun" size={12} /> {r.morningDays}/{days}</span>
                  <span className={`pill ${r.eveningDays >= days ? 'good' : r.eveningDays ? 'ok' : 'low'}`}><Icon name="moon" size={12} /> {r.eveningDays}/{days}</span>
                </div>
                <div className="us-metrics">
                  <Metric icon="store" tone="indigo" label="Sites visited" value={`${num(r.totalSitesVisited)}/${num(r.totalSitesPlanned)}`} bar={pct(r.totalSitesVisited, r.totalSitesPlanned)} />
                  <Metric icon="plus" tone="cyan" label="New sites" value={num(r.newSitesGenerated)} sub={`${num(r.newSitesPlanned)} planned`} />
                  <Metric icon="briefcase" tone="violet" label="Builders / architects" value={num(r.buildersArchitectsVisited)} sub={`${num(r.buildersArchitectsPlanned)} planned`} />
                  <Metric icon="users" tone="cyan" label="Dealers / painters" value={num(r.dealersPaintersVisited)} sub={`${num(r.dealersPaintersPlanned)} planned`} />
                  <Metric icon="clipboard" tone="pink" label="Quotations" value={num(r.quotationsGiven)} sub={`${num(r.quotationsFollowedUp)} followed up`} />
                  <Metric icon="check" tone="green" label="Orders / invoices" value={`${num(r.ordersConfirmed)} / ${num(r.invoicesGenerated)}`} sub={`${num(r.pendingLeads)} leads pending`} />
                  <Metric icon="rupee" tone="gold" label="Business" value={inrShort(r.totalBusinessGenerated)} sub={`of ${inrShort(r.expectedSalesValue)}`} bar={pct(r.totalBusinessGenerated, r.expectedSalesValue)} />
                  <Metric icon="chart" tone="indigo" label="Expected sales" value={inrShort(r.expectedSalesValue)} sub="committed" />
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      <section className="card glass" ref={listRef}>
        <div className="card-head">
          <h3>Daily reports ({list.length}){f.user && list[0] ? ` · ${list[0].user?.name}` : ''}</h3>
          {f.user && <button className="btn ghost sm" onClick={() => setF({ ...f, user: '' })}><Icon name="x" /> Show all</button>}
        </div>
        <div className="report-list">
          {list.map((r) => (
            <div key={r._id} className={`report-item ${open === r._id ? 'open' : ''}`}>
              <button className="report-head" onClick={() => setOpen(open === r._id ? null : r._id)}>
                <div className="avatar sm">{r.user?.name?.[0]}</div>
                <div className="grow">
                  <b>{r.user?.name}</b> {r.user?.role && <span className={`pill tiny role-${r.user.role}`}>{ROLE_LABEL[r.user.role]}</span>}
                  <div className="muted small">{longDate(r.date)}</div>
                </div>
                <div className="report-chips">
                  <span className={`pill ${r.morning ? 'good' : 'low'}`}><Icon name="sun" size={12} /> {r.morning ? time(r.morning.submittedAt) : 'missing'}</span>
                  <span className={`pill ${r.evening ? 'good' : 'low'}`}><Icon name="moon" size={12} /> {r.evening ? time(r.evening.submittedAt) : 'missing'}</span>
                  {r.evening && <span className="pill gold">{inrShort(r.evening.totalBusinessGenerated)}</span>}
                </div>
                <span className={`chev ${open === r._id ? 'up' : ''}`}>⌄</span>
              </button>
              {open === r._id && (
                <div className="report-body">
                  <BdmDetail report={r} />
                </div>
              )}
            </div>
          ))}
          {!list.length && <div className="empty">No reports in this period</div>}
        </div>
      </section>
    </div>
  );
}

function achieved(a, b) {
  const p = pct(a, b);
  return p == null ? 'nothing committed' : `${p}% achieved`;
}

function Metric({ icon, tone, label, value, sub, bar }) {
  return (
    <div className={`us-metric tone-${tone}`}>
      <div className="us-metric-top">
        <span className="us-metric-icon"><Icon name={icon} size={15} /></span>
        <span className="us-metric-label">{label}</span>
      </div>
      <div className="us-metric-value">{value}</div>
      {bar != null && <div className="us-bar"><span style={{ width: `${Math.min(bar, 100)}%` }} /></div>}
      {sub && <div className="us-metric-sub">{sub}{bar != null ? ` · ${bar}%` : ''}</div>}
      {!sub && bar != null && <div className="us-metric-sub">{bar}% achieved</div>}
    </div>
  );
}
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../api/client';
import { useAuth } from '../context/AuthContext';
import FilterBar, { useFilters } from '../components/FilterBar';
import StatCard from '../components/StatCard';
import Icon from '../components/Icon';
import { ColumnChart, DonutChart, GroupedBar, HBar, TrendChart } from '../components/Charts';
import { dShort, inrShort, num } from '../utils/format';

const OUTLET_PREVIEW = 10; // rows shown before "Show all outlets"

export default function Dashboard() {
  const { isAdmin, user } = useAuth();
  const [filters, setFilters, params] = useFilters({ range: '30d' });
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [showAllOutlets, setShowAllOutlets] = useState(false);
  const [showAllZero, setShowAllZero] = useState(false);

  useEffect(() => {
    if (params.range === 'custom' && (!params.from || !params.to)) return;
    setLoading(true);
    api
      .get('/analytics/overview', { params })
      .then((r) => {
        setData(r.data);
        setErr('');
      })
      .catch((e) => setErr(errMsg(e)))
      .finally(() => setLoading(false));
  }, [params]);

  if (err) return <div className="error-box">{err}</div>;
  if (!data) return <><FilterBar filters={filters} setFilters={setFilters} /><div className="splash"><div className="spinner" /></div></>;

  const { summary: s, highlights: h, bySource, byOutlet, daily, hours, weekdays, byStaff, byPurpose, byCustomerType, range } = data;
  const maxOutlet = Math.max(1, ...byOutlet.map((o) => o.walkins));
  const openHours = hours.filter((x) => x.hour >= 8 && x.hour <= 21).map((x) => ({ ...x, label: `${((x.hour + 11) % 12) + 1}${x.hour < 12 ? 'a' : 'p'}` }));
  const outletRows = showAllOutlets ? byOutlet : byOutlet.slice(0, OUTLET_PREVIEW);
  const zero = h.zeroWalkinOutlets;
  const zeroShown = showAllZero ? zero : zero.slice(0, 3);
  const outletChart = byOutlet.map((o) => ({ ...o, short: o.code || o.name.replace(/factory outlet/i, '').trim() }));

  return (
    <div className={`dash ${loading ? 'is-loading' : ''}`}>
      <div className="page-head">
        <div>
          <h2>{isAdmin ? (filters.outlet ? byOutlet[0]?.name || 'Outlet' : 'All Factory Outlets') : user.outlet?.name}</h2>
          <p className="muted">{dShort(range.from)} – {dShort(range.to)} · {range.days} day{range.days > 1 ? 's' : ''}</p>
        </div>
        {isAdmin && filters.outlet && (
          <button className="btn ghost sm" onClick={() => setFilters({ outlet: '' })}><Icon name="x" /> Clear outlet</button>
        )}
      </div>

      <FilterBar filters={filters} setFilters={setFilters} />

      <div className="stats">
        <StatCard icon="walk" label="Total walk-ins" value={num(s.walkins)} delta={s.change.walkins} sub={`${s.avgPerDay} / day · ${num(s.uniqueCustomers)} unique`} />
        <StatCard icon="star" tone="gold" label="GMB reviews" value={num(s.reviews)} delta={s.change.reviews} sub={`${s.reviewRate}% of walk-ins${s.avgRating ? ` · ★ ${s.avgRating}` : ''}`} />
        <StatCard icon="cart" tone="green" label="Purchased" value={num(s.purchases)} delta={s.change.purchases} sub={`${s.conversionRate}% conversion`} />
        <StatCard icon="rupee" tone="pink" label="Billing value" value={inrShort(s.revenue)} delta={s.change.revenue} sub={s.purchases ? `Avg ${inrShort(s.revenue / s.purchases)} / bill` : 'No bills'} />
        <StatCard icon="repeat" tone="cyan" label="Repeat customers" value={num(s.repeat)} sub={`${s.walkins ? Math.round((s.repeat / s.walkins) * 100) : 0}% came back`} />
        {isAdmin && <StatCard icon="store" tone="violet" label="Outlets with walk-ins" value={`${s.activeOutlets}/${byOutlet.length}`} sub={zero.length ? `${zero.length} logged nothing` : 'All outlets active'} />}
      </div>

      {isAdmin && !filters.outlet && (
        <div className="highlights">
          <Highlight icon="trophy" title="Most walk-ins" name={h.topWalkinOutlet?.name} value={h.topWalkinOutlet && `${num(h.topWalkinOutlet.walkins)} walk-ins`} />
          <Highlight icon="star" title="Most GMB reviews" name={h.topReviewOutlet?.name} value={h.topReviewOutlet && `${num(h.topReviewOutlet.reviews)} reviews`} />
          <Highlight icon="check" title="Best review rate" name={h.bestReviewRateOutlet?.name} value={h.bestReviewRateOutlet && `${h.bestReviewRateOutlet.reviewRate}% reviewed`} />
          <Highlight icon="tag" title="Top source" name={h.topSource?.name} value={h.topSource && `${h.topSource.share}% of walk-ins`} />
          {zero.length > 0 && (
            <div className="highlight glass warn">
              <div className="hl-title"><Icon name="alert" /> No walk-ins logged ({zero.length})</div>
              <div className="hl-name small">
                {zeroShown.join(', ')}
                {zero.length > 3 && (
                  <button className="link-btn" onClick={() => setShowAllZero((v) => !v)}>
                    {showAllZero ? ' show less' : ` +${zero.length - 3} more`}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="grid-2-1">
        <section className="card glass">
          <div className="card-head"><h3>Daily walk-ins & reviews</h3></div>
          <TrendChart data={daily} />
        </section>
        <section className="card glass">
          <div className="card-head"><h3>How customers came</h3></div>
          {bySource.length ? <DonutChart data={bySource} /> : <Empty />}
          <div className="legend-list">
            {bySource.slice(0, 6).map((x) => (
              <div key={x.sourceId}><i style={{ background: x.color }} />{x.name}<b>{x.share}%</b></div>
            ))}
          </div>
        </section>
      </div>

      {/* ---------- Source performance ---------- */}
      <section className="card glass">
        <div className="card-head">
          <h3>Source performance</h3>
          <span className="muted small d-only">Tap a source to filter the dashboard</span>
        </div>

        <div className="table-wrap d-only">
          <table className="table">
            <thead>
              <tr><th>Source</th><th className="r">Walk-ins</th><th className="r">Share</th><th className="r">GMB reviews</th><th className="r">Review %</th><th className="r">Purchased</th><th className="r">Conv. %</th><th className="r">Billing</th></tr>
            </thead>
            <tbody>
              {bySource.map((x) => (
                <tr key={x.sourceId} className="clickable" onClick={() => setFilters({ source: x.sourceId })}>
                  <td><span className="dot" style={{ background: x.color }} />{x.name}</td>
                  <td className="r b">{num(x.walkins)}</td>
                  <td className="r">{x.share}%</td>
                  <td className="r">{num(x.reviews)}</td>
                  <td className="r"><Rate v={x.reviewRate} /></td>
                  <td className="r">{num(x.purchases)}</td>
                  <td className="r">{x.conversionRate}%</td>
                  <td className="r">{inrShort(x.revenue)}</td>
                </tr>
              ))}
              {!bySource.length && <tr><td colSpan={8}><Empty /></td></tr>}
            </tbody>
          </table>
        </div>

        <div className="m-list m-only">
          {bySource.map((x) => (
            <button key={x.sourceId} className="m-card" onClick={() => setFilters({ source: x.sourceId })}>
              <div className="m-card-top">
                <span className="m-title"><span className="dot" style={{ background: x.color }} />{x.name}</span>
                <span className="m-big">{num(x.walkins)}</span>
              </div>
              <div className="m-bar"><span style={{ width: `${x.share}%`, background: x.color }} /></div>
              <div className="m-meta">
                <span>{x.share}% share</span>
                <span>★ {num(x.reviews)} <Rate v={x.reviewRate} /></span>
                <span>{x.conversionRate}% conv.</span>
                <span>{inrShort(x.revenue)}</span>
              </div>
            </button>
          ))}
          {!bySource.length && <Empty />}
        </div>
      </section>

      {isAdmin && !filters.outlet && (
        <>
          {/* ---------- Outlet leaderboard ---------- */}
          <section className="card glass">
            <div className="card-head">
              <h3>Outlet leaderboard <span className="muted small">({byOutlet.length})</span></h3>
              <Link to={`/comparison?${new URLSearchParams(params)}`} className="btn ghost sm"><Icon name="grid" /> Outlet × Source</Link>
            </div>

            <div className="table-wrap d-only">
              <table className="table">
                <thead>
                  <tr><th>#</th><th>Outlet</th><th>Walk-ins</th><th className="r">GMB reviews</th><th className="r">Review %</th><th className="r">Purchased</th><th className="r">Conv. %</th><th className="r">Billing</th><th>Top source</th></tr>
                </thead>
                <tbody>
                  {outletRows.map((o, i) => (
                    <tr key={o.outletId} className="clickable" onClick={() => setFilters({ outlet: o.outletId })}>
                      <td><span className={`rank r${i + 1}`}>{i + 1}</span></td>
                      <td><b>{o.name}</b>{o.city && <div className="muted small">{o.city}</div>}</td>
                      <td className="bar-cell">
                        <div className="mini-bar"><span style={{ width: `${(o.walkins / maxOutlet) * 100}%` }} /></div>
                        <b>{num(o.walkins)}</b>
                      </td>
                      <td className="r">{num(o.reviews)}</td>
                      <td className="r"><Rate v={o.reviewRate} /></td>
                      <td className="r">{num(o.purchases)}</td>
                      <td className="r">{o.conversionRate}%</td>
                      <td className="r">{inrShort(o.revenue)}</td>
                      <td>{o.topSource || <span className="muted">—</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="m-list m-only">
              {outletRows.map((o, i) => (
                <button key={o.outletId} className="m-card" onClick={() => setFilters({ outlet: o.outletId })}>
                  <div className="m-card-top">
                    <span className="m-title"><span className={`rank r${i + 1}`}>{i + 1}</span>{o.name}</span>
                    <span className="m-big">{num(o.walkins)}</span>
                  </div>
                  <div className="mini-bar"><span style={{ width: `${(o.walkins / maxOutlet) * 100}%` }} /></div>
                  <div className="m-meta">
                    <span>★ {num(o.reviews)} <Rate v={o.reviewRate} /></span>
                    <span>{num(o.purchases)} bought · {o.conversionRate}%</span>
                    <span>{inrShort(o.revenue)}</span>
                    {o.topSource && <span className="muted">Top: {o.topSource}</span>}
                  </div>
                </button>
              ))}
            </div>

            {byOutlet.length > OUTLET_PREVIEW && (
              <button className="btn ghost block show-more" onClick={() => setShowAllOutlets((v) => !v)}>
                {showAllOutlets ? 'Show top 10 only' : `Show all ${byOutlet.length} outlets`}
              </button>
            )}
          </section>

          <section className="card glass">
            <div className="card-head">
              <h3>Walk-ins vs GMB reviews by outlet</h3>
              {byOutlet.length > 5 && <span className="muted small m-only">Swipe to see all →</span>}
            </div>
            <GroupedBar
              data={outletChart}
              nameKey="short"
              bars={[
                { key: 'walkins', name: 'Walk-ins', color: '#7c8cff' },
                { key: 'reviews', name: 'GMB reviews', color: '#facc15' },
                { key: 'purchases', name: 'Purchased', color: '#34d399' },
              ]}
            />
          </section>
        </>
      )}

      <div className="grid-2">
        <section className="card glass">
          <div className="card-head"><h3>Busiest days</h3></div>
          <ColumnChart data={weekdays} nameKey="day" dataKey="walkins" name="Walk-ins" color="#a78bfa" />
        </section>
        <section className="card glass">
          <div className="card-head"><h3>Busiest hours</h3></div>
          <ColumnChart data={openHours} nameKey="label" dataKey="walkins" name="Walk-ins" color="#38bdf8" />
        </section>
      </div>

      <div className="grid-3">
        <section className="card glass">
          <div className="card-head"><h3>Visit purpose</h3></div>
          {byPurpose.length ? <HBar data={byPurpose} dataKey="walkins" name="Walk-ins" color="#f472b6" /> : <Empty />}
        </section>
        <section className="card glass">
          <div className="card-head"><h3>Customer type</h3></div>
          {byCustomerType.length ? <HBar data={byCustomerType} dataKey="walkins" name="Walk-ins" color="#2dd4bf" /> : <Empty />}
        </section>
        <section className="card glass">
          <div className="card-head"><h3>Staff entries & reviews</h3></div>
          <div className="staff-list">
            {byStaff.map((x, i) => (
              <div key={x.userId || i} className="staff-row">
                <div className="avatar sm">{x.name[0]}</div>
                <div className="grow">
                  <div className="b ellipsis">{x.name}</div>
                  {isAdmin && <div className="muted small ellipsis">{x.outlet}</div>}
                </div>
                <div className="r">
                  <div className="b">{num(x.entries)}</div>
                  <div className="muted small nowrap">★ {x.reviews} ({x.reviewRate}%)</div>
                </div>
              </div>
            ))}
            {!byStaff.length && <Empty />}
          </div>
        </section>
      </div>
    </div>
  );
}

function Highlight({ icon, title, name, value }) {
  return (
    <div className="highlight glass">
      <div className="hl-title"><Icon name={icon} /> {title}</div>
      <div className="hl-name">{name || '—'}</div>
      <div className="hl-value">{value || 'No data yet'}</div>
    </div>
  );
}

export function Rate({ v }) {
  const tone = v >= 40 ? 'good' : v >= 20 ? 'ok' : 'low';
  return <span className={`pill ${tone}`}>{v}%</span>;
}

export function Empty({ text = 'No walk-ins in this period' }) {
  return <div className="empty">{text}</div>;
}

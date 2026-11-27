import { useEffect, useMemo, useState } from 'react';
import api, { errMsg } from '../api/client';
import FilterBar, { useFilters } from '../components/FilterBar';
import { dShort, num } from '../utils/format';
import { Empty, Rate } from './Dashboard';

const METRICS = [
  { key: 'walkins', label: 'Walk-ins' },
  { key: 'reviews', label: 'GMB reviews' },
];

export default function Comparison() {
  const [filters, setFilters, params] = useFilters({ range: '30d' });
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const [metric, setMetric] = useState('walkins');
  const [sortBy, setSortBy] = useState('walkins');

  useEffect(() => {
    if (params.range === 'custom' && (!params.from || !params.to)) return;
    api.get('/analytics/overview', { params }).then((r) => setData(r.data)).catch((e) => setErr(errMsg(e)));
  }, [params]);

  const rows = useMemo(() => {
    if (!data) return [];
    return [...data.byOutlet].sort((a, b) =>
      sortBy === 'name' ? a.name.localeCompare(b.name) : (b[sortBy] || 0) - (a[sortBy] || 0)
    );
  }, [data, sortBy]);

  if (err) return <div className="error-box">{err}</div>;
  if (!data) return <div className="splash"><div className="spinner" /></div>;

  const cols = data.bySource.length ? data.bySource : [];
  const max = Math.max(1, ...rows.flatMap((o) => cols.map((c) => o.sources[c.sourceId]?.[metric] || 0)));
  const th = (key, label, cls = 'r') => (
    <th className={`${cls} sortable ${sortBy === key ? 'sorted' : ''}`} onClick={() => setSortBy(key)}>{label}</th>
  );

  return (
    <div className="dash">
      <div className="page-head">
        <div>
          <h2>Outlet × Source comparison</h2>
          <p className="muted">{dShort(data.range.from)} – {dShort(data.range.to)} · which outlet gets walk-ins from which channel</p>
        </div>
        <div className="seg">
          {METRICS.map((m) => (
            <button key={m.key} className={metric === m.key ? 'active' : ''} onClick={() => setMetric(m.key)}>{m.label}</button>
          ))}
        </div>
      </div>

      <FilterBar filters={filters} setFilters={setFilters} />

      <section className="card glass">
        <div className="table-wrap">
          <table className="table heat">
            <thead>
              <tr>
                {th('name', 'Outlet', 'sticky')}
                {cols.map((c) => (
                  <th key={c.sourceId} className="r"><span className="dot" style={{ background: c.color }} />{c.name}</th>
                ))}
                {th('walkins', 'Total walk-ins')}
                {th('reviews', 'Reviews')}
                {th('reviewRate', 'Review %')}
              </tr>
            </thead>
            <tbody>
              {rows.map((o) => (
                <tr key={o.outletId}>
                  <td className="sticky b">{o.name}</td>
                  {cols.map((c) => {
                    const v = o.sources[c.sourceId]?.[metric] || 0;
                    return (
                      <td key={c.sourceId} className="r heat-cell" style={{ '--a': v ? 0.12 + (v / max) * 0.75 : 0 }}>
                        {v ? num(v) : <span className="muted">·</span>}
                      </td>
                    );
                  })}
                  <td className="r b">{num(o.walkins)}</td>
                  <td className="r">{num(o.reviews)}</td>
                  <td className="r"><Rate v={o.reviewRate} /></td>
                </tr>
              ))}
              {!rows.length && <tr><td colSpan={cols.length + 4}><Empty /></td></tr>}
            </tbody>
            {rows.length > 0 && (
              <tfoot>
                <tr>
                  <td className="sticky b">All outlets</td>
                  {cols.map((c) => <td key={c.sourceId} className="r b">{num(c[metric])}</td>)}
                  <td className="r b">{num(data.summary.walkins)}</td>
                  <td className="r b">{num(data.summary.reviews)}</td>
                  <td className="r"><Rate v={data.summary.reviewRate} /></td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </section>
    </div>
  );
}

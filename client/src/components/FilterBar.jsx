import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import Icon from './Icon';

export const PRESETS = [
  { key: 'today', label: 'Today' },
  { key: 'yesterday', label: 'Yesterday' },
  { key: '7d', label: 'Last 7 days' },
  { key: '30d', label: 'Last 30 days' },
  { key: 'this_month', label: 'This month' },
  { key: '90d', label: 'Last 90 days' },
  { key: 'custom', label: 'Custom' },
];

/** Filters live in the URL so a filtered view can be bookmarked / shared */
export function useFilters(defaults = { range: '30d' }) {
  const [sp, setSp] = useSearchParams();
  const filters = useMemo(() => {
    const f = { ...defaults };
    sp.forEach((v, k) => (f[k] = v));
    return f;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sp]);
  const setFilters = (patch) => {
    const next = { ...filters, ...patch };
    Object.keys(next).forEach((k) => (next[k] === '' || next[k] === undefined || next[k] === null) && delete next[k]);
    setSp(next, { replace: true });
  };
  const params = useMemo(() => {
    const p = { ...filters };
    if (p.range !== 'custom') {
      delete p.from;
      delete p.to;
    }
    return p;
  }, [filters]);
  return [filters, setFilters, params];
}

export function useLookups() {
  const [outlets, setOutlets] = useState([]);
  const [sources, setSources] = useState([]);
  useEffect(() => {
    api.get('/outlets').then((r) => setOutlets(r.data));
    api.get('/sources').then((r) => setSources(r.data));
  }, []);
  return { outlets, sources };
}

export default function FilterBar({ filters, setFilters, extra, showAll }) {
  const { isAdmin } = useAuth();
  const { outlets, sources } = useLookups();

  return (
    <div className="filterbar glass">
      <div className="chips">
        {showAll && (
          <button className={`chip ${filters.range === 'all' ? 'active' : ''}`} onClick={() => setFilters({ range: 'all' })}>All time</button>
        )}
        {PRESETS.map((p) => (
          <button key={p.key} className={`chip ${filters.range === p.key ? 'active' : ''}`} onClick={() => setFilters({ range: p.key })}>
            {p.label}
          </button>
        ))}
      </div>

      <div className="filter-row">
        {filters.range === 'custom' && (
          <div className="date-pair">
            <Icon name="calendar" />
            <input type="date" value={filters.from || ''} onChange={(e) => setFilters({ from: e.target.value })} />
            <span>to</span>
            <input type="date" value={filters.to || ''} min={filters.from} onChange={(e) => setFilters({ to: e.target.value })} />
          </div>
        )}
        {isAdmin && (
          <select value={filters.outlet || ''} onChange={(e) => setFilters({ outlet: e.target.value })}>
            <option value="">All outlets</option>
            {outlets.map((o) => (
              <option key={o._id} value={o._id}>{o.name}{o.active ? '' : ' (inactive)'}</option>
            ))}
          </select>
        )}
        <select value={filters.source || ''} onChange={(e) => setFilters({ source: e.target.value })}>
          <option value="">All sources</option>
          {sources.map((s) => (
            <option key={s._id} value={s._id}>{s.name}</option>
          ))}
        </select>
        {extra}
      </div>
    </div>
  );
}

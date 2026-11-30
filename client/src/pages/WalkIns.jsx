import { useEffect, useState } from 'react';
import api, { downloadFile, errMsg } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import FilterBar, { useFilters } from '../components/FilterBar';
import Modal from '../components/Modal';
import WalkInForm from '../components/WalkInForm';
import Icon from '../components/Icon';
import { dt, inr, num } from '../utils/format';

export default function WalkIns() {
  const { isAdmin } = useAuth();
  const toast = useToast();
  const [filters, setFilters, params] = useFilters({ range: '7d' });
  const [data, setData] = useState({ items: [], total: 0, pages: 1 });
  const [loading, setLoading] = useState(false);
  const [q, setQ] = useState(filters.q || '');
  const [editing, setEditing] = useState(null);
  const page = Number(filters.page || 1);

  const load = () => {
    if (params.range === 'custom' && (!params.from || !params.to)) return;
    setLoading(true);
    api
      .get('/walkins', { params: { ...params, limit: 25 } })
      .then((r) => setData(r.data))
      .catch((e) => toast(errMsg(e), 'error'))
      .finally(() => setLoading(false));
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(load, [params]);

  useEffect(() => {
    const t = setTimeout(() => q !== (filters.q || '') && setFilters({ q, page: 1 }), 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const setF = (patch) => setFilters({ ...patch, page: 1 });

  const toggleReview = async (w) => {
    try {
      const r = await api.patch(`/walkins/${w._id}/review`, { gmbReviewed: !w.gmbReviewed });
      setData((d) => ({ ...d, items: d.items.map((x) => (x._id === w._id ? r.data : x)) }));
      toast(r.data.gmbReviewed ? 'Marked as reviewed ★' : 'Review removed');
    } catch (e) {
      toast(errMsg(e), 'error');
    }
  };

  const remove = async (w) => {
    if (!window.confirm(`Delete walk-in of ${w.customerName}?`)) return;
    await api.delete(`/walkins/${w._id}`);
    toast('Deleted');
    load();
  };

  const exportCsv = () => downloadFile('/walkins/export', params, `walkins-${new Date().toISOString().slice(0, 10)}.csv`).catch((e) => toast(errMsg(e), 'error'));

  return (
    <div>
      <div className="page-head">
        <div>
          <h2>Walk-in register</h2>
          <p className="muted">{num(data.total)} walk-ins match the filters</p>
        </div>
        <button className="btn ghost sm" onClick={exportCsv}><Icon name="download" /> Export CSV</button>
      </div>

      <FilterBar
        filters={filters}
        setFilters={setF}
        showAll
        extra={
          <>
            <select value={filters.reviewed || ''} onChange={(e) => setF({ reviewed: e.target.value })}>
              <option value="">Review: any</option>
              <option value="yes">GMB reviewed</option>
              <option value="no">Not reviewed</option>
            </select>
            <select value={filters.purchased || ''} onChange={(e) => setF({ purchased: e.target.value })}>
              <option value="">Purchase: any</option>
              <option value="yes">Purchased</option>
              <option value="no">Not purchased</option>
            </select>
            <div className="search">
              <Icon name="search" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, phone, place…" />
            </div>
          </>
        }
      />

      <section className={`card glass ${loading ? 'is-loading' : ''}`}>
                <div className="table-wrap d-only">
          <table className="table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Customer</th>
                {isAdmin && <th>Outlet</th>}
                <th>Source</th>
                <th>Purpose</th>
                <th className="r">Bill</th>
                <th className="c">GMB review</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.items.map((w) => (
                <tr key={w._id}>
                  <td className="nowrap small">{dt(w.visitDate)}</td>
                  <td>
                    <b>{w.customerName}</b> {w.isRepeat && <span className="pill tiny">Repeat</span>}
                    <div className="muted small">{[w.phone, w.location, w.customerType].filter(Boolean).join(' · ')}</div>
                  </td>
                  {isAdmin && <td className="small">{w.outlet?.name}</td>}
                  <td>
                    <span className="dot" style={{ background: w.source?.color }} />{w.source?.name}
                    {w.sourceDetail && <div className="muted small">{w.sourceDetail}</div>}
                  </td>
                  <td className="small">{w.purpose}</td>
                  <td className="r">{w.purchased ? inr(w.billAmount) : <span className="muted">—</span>}</td>
                  <td className="c">
                    <button className={`review-btn ${w.gmbReviewed ? 'on' : ''}`} onClick={() => toggleReview(w)} title="Toggle review">
                      {w.gmbReviewed ? `★ Reviewed${w.gmbRating ? ` (${w.gmbRating})` : ''}` : 'Mark reviewed'}
                    </button>
                  </td>
                  <td className="actions">
                    <button className="icon-btn" onClick={() => setEditing(w)} title="Edit"><Icon name="edit" /></button>
                    {isAdmin && <button className="icon-btn danger" onClick={() => remove(w)} title="Delete"><Icon name="trash" /></button>}
                  </td>
                </tr>
              ))}
              {!data.items.length && (
                <tr><td colSpan={8}><div className="empty">{loading ? 'Loading…' : 'No walk-ins found'}</div></td></tr>
              )}
            </tbody>
          </table>
        </div>
        {/* Mobile: one card per walk-in */}
        <div className="m-list m-only">
          {data.items.map((w) => (
            <div key={w._id} className="m-card static">
              <div className="m-card-top">
                <span className="m-title">
                  {w.customerName} {w.isRepeat && <span className="pill tiny">Repeat</span>}
                </span>
                {w.purchased ? <span className="b">{inr(w.billAmount)}</span> : <span className="muted small">No purchase</span>}
              </div>
              <div className="muted small">{dt(w.visitDate)}{isAdmin && w.outlet ? ` · ${w.outlet.name}` : ''}</div>
              {w.phone && (
                <a className="small" href={`tel:${w.phone}`}>{w.phone}</a>
              )}
              <div className="m-meta">
                <span><span className="dot" style={{ background: w.source?.color }} />{w.source?.name}{w.sourceDetail ? ` (${w.sourceDetail})` : ''}</span>
                <span>{w.purpose}</span>
                {w.location && <span>{w.location}</span>}
              </div>
              <div className="m-actions">
                <button className={`review-btn ${w.gmbReviewed ? 'on' : ''}`} onClick={() => toggleReview(w)}>
                  {w.gmbReviewed ? `★ Reviewed${w.gmbRating ? ` (${w.gmbRating})` : ''}` : 'Mark reviewed'}
                </button>
                <div>
                  <button className="icon-btn" onClick={() => setEditing(w)} aria-label="Edit"><Icon name="edit" /></button>
                  {isAdmin && <button className="icon-btn danger" onClick={() => remove(w)} aria-label="Delete"><Icon name="trash" /></button>}
                </div>
              </div>
            </div>
          ))}
          {!data.items.length && <div className="empty">{loading ? 'Loading…' : 'No walk-ins found'}</div>}
        </div>
        {data.pages > 1 && (
          <div className="pager">
            <button className="btn ghost sm" disabled={page <= 1} onClick={() => setFilters({ page: page - 1 })}>‹ Prev</button>
            <span>Page {page} of {data.pages}</span>
            <button className="btn ghost sm" disabled={page >= data.pages} onClick={() => setFilters({ page: page + 1 })}>Next ›</button>
          </div>
        )}
      </section>

      {editing && (
        <Modal title={`Edit walk-in · ${editing.customerName}`} onClose={() => setEditing(null)} wide>
          <WalkInForm
            initial={editing}
            submitLabel="Update walk-in"
            onSaved={(w) => {
              setData((d) => ({ ...d, items: d.items.map((x) => (x._id === w._id ? w : x)) }));
              setEditing(null);
              toast('Walk-in updated');
            }}
          />
        </Modal>
      )}
    </div>
  );
}

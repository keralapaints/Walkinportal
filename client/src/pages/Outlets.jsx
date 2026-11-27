import { useEffect, useState } from 'react';
import api, { errMsg } from '../api/client';
import { useToast } from '../components/Toast';
import Modal from '../components/Modal';
import Icon from '../components/Icon';
import { num } from '../utils/format';

const empty = { name: '', code: '', city: '', district: '', address: '', phone: '', gmbReviewLink: '', active: true };

export default function Outlets() {
  const toast = useToast();
  const [rows, setRows] = useState([]);
  const [edit, setEdit] = useState(null);
  const [err, setErr] = useState('');

  const load = () => api.get('/outlets', { params: { withCounts: true } }).then((r) => setRows(r.data));
  useEffect(() => {
    load();
  }, []);

  const save = async (e) => {
    e.preventDefault();
    setErr('');
    try {
      if (edit._id) await api.put(`/outlets/${edit._id}`, edit);
      else await api.post('/outlets', edit);
      toast('Outlet saved');
      setEdit(null);
      load();
    } catch (e2) {
      setErr(errMsg(e2));
    }
  };

  const remove = async (o) => {
    if (!window.confirm(`Delete ${o.name}?`)) return;
    const r = await api.delete(`/outlets/${o._id}`);
    toast(r.data.message);
    load();
  };

  const set = (k) => (e) => setEdit((x) => ({ ...x, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  return (
    <div>
      <div className="page-head">
        <div><h2>Factory outlets</h2><p className="muted">{rows.length} outlets</p></div>
        <button className="btn primary" onClick={() => { setErr(''); setEdit({ ...empty }); }}><Icon name="plus" /> Add outlet</button>
      </div>

      <div className="cards-grid">
        {rows.map((o) => (
          <div key={o._id} className={`card glass outlet-card ${o.active ? '' : 'inactive'}`}>
            <div className="card-head">
              <div>
                <h3>{o.name}</h3>
                <div className="muted small">{[o.code, o.city, o.district].filter(Boolean).join(' · ')}</div>
              </div>
              {!o.active && <span className="pill low">Inactive</span>}
            </div>
            <div className="outlet-stats">
              <div><b>{num(o.totalWalkins)}</b><span>Walk-ins</span></div>
              <div><b>{num(o.totalReviews)}</b><span>Reviews</span></div>
              <div><b>{o.staffCount}</b><span>Staff</span></div>
            </div>
            <div className="muted small">{o.gmbReviewLink ? <a href={o.gmbReviewLink} target="_blank" rel="noreferrer"><Icon name="link" size={14} /> Google review link set</a> : '⚠ No Google review link'}</div>
            <div className="row-end">
              <button className="btn ghost sm" onClick={() => { setErr(''); setEdit(o); }}><Icon name="edit" /> Edit</button>
              <button className="btn ghost sm danger" onClick={() => remove(o)}><Icon name="trash" /></button>
            </div>
          </div>
        ))}
      </div>

      {edit && (
        <Modal title={edit._id ? 'Edit outlet' : 'Add outlet'} onClose={() => setEdit(null)}>
          <form onSubmit={save} className="stack">
            <div className="form-grid">
              <label>Outlet name *<input value={edit.name} onChange={set('name')} required /></label>
              <label>Code<input value={edit.code || ''} onChange={set('code')} placeholder="e.g. KOC" /></label>
              <label>City<input value={edit.city || ''} onChange={set('city')} /></label>
              <label>District<input value={edit.district || ''} onChange={set('district')} /></label>
              <label>Phone<input value={edit.phone || ''} onChange={set('phone')} /></label>
            </div>
            <label>Address<textarea rows={2} value={edit.address || ''} onChange={set('address')} /></label>
            <label>Google review link (GMB)
              <input value={edit.gmbReviewLink || ''} onChange={set('gmbReviewLink')} placeholder="https://g.page/r/xxxx/review" />
              <small className="muted">Google Business Profile → "Ask for reviews" → copy link. Staff get a QR + WhatsApp button with this link.</small>
            </label>
            <label className="switch-row">
              <input type="checkbox" checked={edit.active} onChange={set('active')} /><span className="switch" /><span><b>Active</b></span>
            </label>
            {err && <div className="error-box">{err}</div>}
            <button className="btn primary block">Save outlet</button>
          </form>
        </Modal>
      )}
    </div>
  );
}

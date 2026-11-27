import { useEffect, useState } from 'react';
import api, { errMsg } from '../api/client';
import { useToast } from '../components/Toast';
import Modal from '../components/Modal';
import Icon from '../components/Icon';

const CATS = ['Digital', 'Offline', 'Referral', 'Telecalling', 'Other'];
const empty = { name: '', category: 'Digital', color: '#7c8cff', requiresDetail: false, detailLabel: '', sortOrder: 0, active: true };

export default function Sources() {
  const toast = useToast();
  const [rows, setRows] = useState([]);
  const [edit, setEdit] = useState(null);
  const [err, setErr] = useState('');

  const load = () => api.get('/sources').then((r) => setRows(r.data));
  useEffect(() => {
    load();
  }, []);

  const save = async (e) => {
    e.preventDefault();
    setErr('');
    try {
      const body = { ...edit, sortOrder: Number(edit.sortOrder || 0) };
      if (edit._id) await api.put(`/sources/${edit._id}`, body);
      else await api.post('/sources', body);
      toast('Source saved');
      setEdit(null);
      load();
    } catch (e2) {
      setErr(errMsg(e2));
    }
  };

  const remove = async (s) => {
    if (!window.confirm(`Remove "${s.name}"?`)) return;
    const r = await api.delete(`/sources/${s._id}`);
    toast(r.data.message);
    load();
  };

  const set = (k) => (e) => setEdit((x) => ({ ...x, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  return (
    <div>
      <div className="page-head">
        <div>
          <h2>Walk-in sources</h2>
          <p className="muted">The “How did the customer come?” dropdown on the entry form</p>
        </div>
        <button className="btn primary" onClick={() => { setErr(''); setEdit({ ...empty, sortOrder: rows.length + 1 }); }}><Icon name="plus" /> Add source</button>
      </div>

      <section className="card glass">
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Order</th><th>Source</th><th>Category</th><th>Extra field</th><th>Status</th><th /></tr></thead>
            <tbody>
              {rows.map((s) => (
                <tr key={s._id} className={s.active ? '' : 'faded'}>
                  <td>{s.sortOrder}</td>
                  <td><span className="dot" style={{ background: s.color }} /><b>{s.name}</b></td>
                  <td>{s.category}</td>
                  <td>{s.requiresDetail ? s.detailLabel || 'Details' : <span className="muted">—</span>}</td>
                  <td>{s.active ? <span className="pill good">Visible</span> : <span className="pill low">Hidden</span>}</td>
                  <td className="actions">
                    <button className="icon-btn" onClick={() => { setErr(''); setEdit(s); }}><Icon name="edit" /></button>
                    <button className="icon-btn danger" onClick={() => remove(s)}><Icon name="trash" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {edit && (
        <Modal title={edit._id ? 'Edit source' : 'Add source'} onClose={() => setEdit(null)}>
          <form onSubmit={save} className="stack">
            <div className="form-grid">
              <label>Name *<input value={edit.name} onChange={set('name')} required placeholder="e.g. Instagram Ad" /></label>
              <label>Category
                <select value={edit.category} onChange={set('category')}>{CATS.map((c) => <option key={c}>{c}</option>)}</select>
              </label>
              <label>Chart colour<input type="color" value={edit.color} onChange={set('color')} /></label>
              <label>Display order<input type="number" value={edit.sortOrder} onChange={set('sortOrder')} /></label>
            </div>
            <label className="switch-row">
              <input type="checkbox" checked={edit.requiresDetail} onChange={set('requiresDetail')} /><span className="switch" />
              <span><b>Ask for extra detail</b><small>e.g. CRE name, referrer name, campaign</small></span>
            </label>
            {edit.requiresDetail && <label>Detail field label<input value={edit.detailLabel || ''} onChange={set('detailLabel')} placeholder="CRE Name" /></label>}
            <label className="switch-row">
              <input type="checkbox" checked={edit.active} onChange={set('active')} /><span className="switch" /><span><b>Show in dropdown</b></span>
            </label>
            {err && <div className="error-box">{err}</div>}
            <button className="btn primary block">Save source</button>
          </form>
        </Modal>
      )}
    </div>
  );
}

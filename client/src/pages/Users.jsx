import { useEffect, useState } from 'react';
import api, { errMsg } from '../api/client';
import { useToast } from '../components/Toast';
import { useLookups } from '../components/FilterBar';
import Modal from '../components/Modal';
import Icon from '../components/Icon';
import { dt } from '../utils/format';

const empty = { name: '', email: '', phone: '', password: '', role: 'outlet', outlet: '', active: true, reportEnabled: false };

export default function Users() {
  const toast = useToast();
  const { outlets } = useLookups();
  const [rows, setRows] = useState([]);
  const [edit, setEdit] = useState(null);
  const [err, setErr] = useState('');

  const load = () => api.get('/users').then((r) => setRows(r.data));
  useEffect(() => {
    load();
  }, []);

  const save = async (e) => {
    e.preventDefault();
    setErr('');
    try {
      const body = { ...edit, outlet: edit.outlet?._id || edit.outlet };
      if (!body.password) delete body.password;
      if (edit._id) await api.put(`/users/${edit._id}`, body);
      else await api.post('/users', body);
      toast('User saved');
      setEdit(null);
      load();
    } catch (e2) {
      setErr(errMsg(e2));
    }
  };

  const remove = async (u) => {
    if (!window.confirm(`Delete user ${u.name}?`)) return;
    try {
      await api.delete(`/users/${u._id}`);
      toast('User deleted');
      load();
    } catch (e) {
      toast(errMsg(e), 'error');
    }
  };

  const set = (k) => (e) => setEdit((x) => ({ ...x, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  return (
    <div>
      <div className="page-head">
        <div><h2>Users</h2><p className="muted">Admins see all outlets. Outlet users only log & see their own outlet.</p></div>
        <button className="btn primary" onClick={() => { setErr(''); setEdit({ ...empty }); }}><Icon name="plus" /> Add user</button>
      </div>

      <section className="card glass">
        <div className="table-wrap">
          <table className="table">
           <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Outlet</th><th>Daily report</th><th>Last login</th><th>Status</th><th /></tr></thead>
            <tbody>
              {rows.map((u) => (
                <tr key={u._id} className={u.active ? '' : 'faded'}>
                  <td><b>{u.name}</b>{u.phone && <div className="muted small">{u.phone}</div>}</td>
                  <td>{u.email}</td>
                  <td>{u.role === 'admin' ? <span className="pill violet">Admin</span> : u.role === 'bdm' ? <span className="pill gold">BDM</span> : u.role === 'asm' ? <span className="pill gold">ASM</span> : <span className="pill">Outlet</span>}</td>
                   <td>{u.outlet?.name || <span className="muted">{['bdm', 'asm'].includes(u.role) ? '—' : 'All'}</span>}</td>
                  <td>{u.reportEnabled ? <span className="pill good">Enabled</span> : <span className="muted">—</span>}</td>
                  <td className="small">{u.lastLoginAt ? dt(u.lastLoginAt) : <span className="muted">Never</span>}</td>
                  <td>{u.active ? <span className="pill good">Active</span> : <span className="pill low">Disabled</span>}</td>
                  <td className="actions">
                    <button className="icon-btn" onClick={() => { setErr(''); setEdit({ ...u, password: '' }); }}><Icon name="edit" /></button>
                    <button className="icon-btn danger" onClick={() => remove(u)}><Icon name="trash" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {edit && (
        <Modal title={edit._id ? 'Edit user' : 'Add user'} onClose={() => setEdit(null)}>
          <form onSubmit={save} className="stack">
            <div className="form-grid">
              <label>Name *<input value={edit.name} onChange={set('name')} required /></label>
              <label>Email *<input type="email" value={edit.email} onChange={set('email')} required /></label>
              <label>Phone<input value={edit.phone || ''} onChange={set('phone')} /></label>
              <label>{edit._id ? 'New password (optional)' : 'Password *'}
                <input type="text" value={edit.password} onChange={set('password')} required={!edit._id} minLength={6} />
              </label>
              <label>Role
                <select value={edit.role} onChange={set('role')}>
                  <option value="outlet">Outlet staff</option>
                                    <option value="bdm">BDM (Business Development)</option>
                  <option value="asm">ASM (Area Sales Manager)</option>
                  <option value="admin">Admin</option>
                </select>
              </label>
              {edit.role === 'outlet' && (
                <label>Outlet *
                  <select value={edit.outlet?._id || edit.outlet || ''} onChange={set('outlet')} required>
                    <option value="">Select outlet</option>
                    {outlets.map((o) => <option key={o._id} value={o._id}>{o.name}</option>)}
                  </select>
                </label>
              )}
            </div>
            {!['bdm', 'asm'].includes(edit.role) && (
              <label className="switch-row">
                <input type="checkbox" checked={Boolean(edit.reportEnabled)} onChange={set('reportEnabled')} /><span className="switch" />
                <span><b>Daily activity report</b><small>User gets leads + the Daily Report page (Bhadram, tokens, contractors, reviews…)</small></span>
              </label>
            )}
            {['bdm', 'asm'].includes(edit.role) && (
              <div className="info-box">BDMs and ASMs only see their own <b>Report</b> page (Morning commitment + Evening report). No outlet needed.</div>
            )}
            <label className="switch-row">
              <input type="checkbox" checked={edit.active} onChange={set('active')} /><span className="switch" /><span><b>Active</b><small>Disabled users can't log in</small></span>
            </label>
            {err && <div className="error-box">{err}</div>}
            <button className="btn primary block">Save user</button>
          </form>
        </Modal>
      )}
    </div>
  );
}

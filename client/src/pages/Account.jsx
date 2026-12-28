import { useState } from 'react';
import api, { errMsg } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';

export default function Account() {
  const { user } = useAuth();
  const toast = useToast();
  const [f, setF] = useState({ currentPassword: '', newPassword: '' });
  const [err, setErr] = useState('');

  const save = async (e) => {
    e.preventDefault();
    setErr('');
    try {
      await api.put('/auth/change-password', f);
      toast('Password updated');
      setF({ currentPassword: '', newPassword: '' });
    } catch (e2) {
      setErr(errMsg(e2));
    }
  };

  return (
    <div className="narrow">
      <div className="page-head"><div><h2>My account</h2></div></div>
      <section className="card glass">
        <div className="kv"><span>Name</span><b>{user.name}</b></div>
        <div className="kv"><span>Email</span><b>{user.email}</b></div>
        <div className="kv"><span>Role</span><b>{user.role === 'admin' ? 'Administrator' : user.role === 'bdm' ? 'BDM (Business Development)' : user.role === 'asm' ? 'ASM (Area Sales Manager)' : 'Outlet staff'}</b></div>
        {user.outlet && <div className="kv"><span>Outlet</span><b>{user.outlet.name}</b></div>}
      </section>
      <section className="card glass">
        <h3>Change password</h3>
        <form onSubmit={save} className="stack">
          <label>Current password<input type="password" value={f.currentPassword} onChange={(e) => setF({ ...f, currentPassword: e.target.value })} required /></label>
          <label>New password<input type="password" value={f.newPassword} onChange={(e) => setF({ ...f, newPassword: e.target.value })} required minLength={6} /></label>
          {err && <div className="error-box">{err}</div>}
          <button className="btn primary">Update password</button>
        </form>
      </section>
    </div>
  );
}

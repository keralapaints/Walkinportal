import { useEffect, useMemo, useState } from 'react';
import api, { errMsg } from '../api/client';
import { useToast } from '../components/Toast';
import Icon from '../components/Icon';
import { dt } from '../utils/format';
import { statusClass } from './MyReport';

/** "Name, Phone, Place, Details" per line – commas or tabs (paste straight from Excel) */
function parseLines(text) {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [name, phone, place, ...rest] = line.split(line.includes('\t') ? '\t' : ',').map((s) => s.trim());
      return { name, phone, place, details: rest.join(', ') };
    })
    .filter((l) => l.name);
}

export default function Leads() {
  const toast = useToast();
  const [users, setUsers] = useState([]);
  const [statuses, setStatuses] = useState([]);
  const [leads, setLeads] = useState([]);
  const [assignTo, setAssignTo] = useState('');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState({ user: '', status: '', q: '' });

  const parsed = useMemo(() => parseLines(text), [text]);

  useEffect(() => {
    api.get('/reports/users').then((r) => setUsers(r.data));
    api.get('/leads/meta').then((r) => setStatuses(r.data.statuses));
  }, []);

  const load = () => api.get('/leads', { params: f }).then((r) => setLeads(r.data)).catch((e) => toast(errMsg(e), 'error'));
  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [f]);

  const assign = async () => {
    if (!assignTo) return toast('Select a user first', 'error');
    if (!parsed.length) return toast('Add at least one lead', 'error');
    setBusy(true);
    try {
      const { data } = await api.post('/leads', { assignedTo: assignTo, leads: parsed });
      toast(data.message);
      setText('');
      load();
    } catch (e) {
      toast(errMsg(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (l) => {
    if (!window.confirm(`Delete lead ${l.name}?`)) return;
    await api.delete(`/leads/${l._id}`);
    setLeads((ls) => ls.filter((x) => x._id !== l._id));
  };

  const reassign = async (l, userId) => {
    const { data } = await api.put(`/leads/${l._id}`, { assignedTo: userId });
    setLeads((ls) => ls.map((x) => (x._id === l._id ? data : x)));
    toast(`Moved to ${data.assignedTo?.name}`);
  };

  return (
    <div>
      <div className="page-head">
        <div>
          <h2>Assign leads</h2>
          <p className="muted">Give leads to report users – they update the call status from their Daily Report.</p>
        </div>
      </div>

      <section className="card glass">
        <div className="form-grid">
          <label>Assign to *
            <select value={assignTo} onChange={(e) => setAssignTo(e.target.value)}>
              <option value="">Select user</option>
              {users.map((u) => <option key={u._id} value={u._id}>{u.name}{u.outlet ? ` · ${u.outlet.name}` : ''}</option>)}
            </select>
          </label>
        </div>
        {!users.length && (
          <p className="muted small">No users have the Daily Report enabled. Go to <b>Users</b> → edit a user → tick <b>Daily activity report</b>.</p>
        )}
        <label className="mt">Leads – one per line: <span className="muted">Name, Phone, Place, Details</span>
          <textarea
            rows={6}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={'Rajesh Kumar, 9847000001, Aluva, Interested in exterior emulsion\nSuma P, 9847000002, Kakkanad'}
          />
          <small className="muted">You can paste rows straight from Excel (Name | Phone | Place | Details).</small>
        </label>
        <div className="assign-foot">
          <span className="muted">{parsed.length} lead(s) ready</span>
          <button className="btn primary" disabled={busy} onClick={assign}><Icon name="plus" /> Assign {parsed.length || ''} lead(s)</button>
        </div>
      </section>

      <div className="filterbar glass">
        <div className="filter-row">
          <select value={f.user} onChange={(e) => setF({ ...f, user: e.target.value })}>
            <option value="">All users</option>
            {users.map((u) => <option key={u._id} value={u._id}>{u.name}</option>)}
          </select>
          <select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>
            <option value="">All statuses</option>
            {statuses.map((s) => <option key={s}>{s}</option>)}
          </select>
          <div className="search">
            <Icon name="search" />
            <input value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} placeholder="Name, phone, place…" />
          </div>
        </div>
      </div>

      <section className="card glass">
        <div className="card-head"><h3>Leads ({leads.length})</h3></div>
        <div className="table-wrap d-only">
          <table className="table">
            <thead>
              <tr><th>Lead</th><th>Assigned to</th><th>Status</th><th>Remarks</th><th>Updated</th><th /></tr>
            </thead>
            <tbody>
              {leads.map((l) => (
                <tr key={l._id}>
                  <td><b>{l.name}</b><div className="muted small">{[l.phone, l.place, l.details].filter(Boolean).join(' · ')}</div></td>
                  <td>
                    <select className="inline-select" value={l.assignedTo?._id || ''} onChange={(e) => reassign(l, e.target.value)}>
                      {users.map((u) => <option key={u._id} value={u._id}>{u.name}</option>)}
                      {!users.some((u) => u._id === l.assignedTo?._id) && <option value={l.assignedTo?._id}>{l.assignedTo?.name}</option>}
                    </select>
                  </td>
                  <td>
                    <span className={`status-pill ${statusClass(l.callStatus)}`}>{l.callStatus}</span>
                    {l.followUpDate && <div className="muted small">Call back {l.followUpDate}</div>}
                  </td>
                  <td className="small">{l.remarks || <span className="muted">—</span>}</td>
                  <td className="small nowrap">{dt(l.calledAt || l.createdAt)}</td>
                  <td className="actions"><button className="icon-btn danger" onClick={() => remove(l)} aria-label="Delete"><Icon name="trash" /></button></td>
                </tr>
              ))}
              {!leads.length && <tr><td colSpan={6}><div className="empty">No leads</div></td></tr>}
            </tbody>
          </table>
        </div>
        <div className="m-list m-only">
          {leads.map((l) => (
            <div key={l._id} className="m-card static">
              <div className="m-card-top">
                <span className="m-title">{l.name}</span>
                <span className={`status-pill ${statusClass(l.callStatus)}`}>{l.callStatus}</span>
              </div>
              <div className="muted small">{[l.phone, l.place, l.details].filter(Boolean).join(' · ')}</div>
              <div className="m-meta">
                <span>👤 {l.assignedTo?.name}</span>
                {l.remarks && <span>“{l.remarks}”</span>}
                {l.followUpDate && <span>Call back {l.followUpDate}</span>}
              </div>
              <div className="m-actions">
                <span className="muted small">{dt(l.calledAt || l.createdAt)}</span>
                <button className="icon-btn danger" onClick={() => remove(l)} aria-label="Delete"><Icon name="trash" /></button>
              </div>
            </div>
          ))}
          {!leads.length && <div className="empty">No leads</div>}
        </div>
      </section>
    </div>
  );
}
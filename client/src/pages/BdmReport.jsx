import { useEffect, useState } from 'react';
import api, { errMsg } from '../api/client';
import { useToast } from '../components/Toast';
import Icon from '../components/Icon';
import BdmDetail from '../components/BdmDetail';
import { longDate } from '../components/ReportDetail';
import { inr, num, ymdLocal } from '../utils/format';
import { MORNING_NUM, MORNING_TEXT, EVENING_NUM, EVENING_TEXT, ROLE_LABEL } from '../utils/bdmFields';
import { useAuth } from '../context/AuthContext';

const PARTS = {
  morning: { title: 'Morning commitment', icon: 'sun', nums: MORNING_NUM, texts: MORNING_TEXT },
  evening: { title: 'Evening report', icon: 'moon', nums: EVENING_NUM, texts: EVENING_TEXT },
};

const blank = (part) => Object.fromEntries([...PARTS[part].nums, ...PARTS[part].texts].map((f) => [f.key, '']));
const toForm = (part, data) =>
  data ? Object.fromEntries([...PARTS[part].nums, ...PARTS[part].texts].map((f) => [f.key, data[f.key] ?? ''])) : blank(part);

/** BDM's own page: Morning Commitment + Evening Report for a day */
export default function BdmReport() {
  const toast = useToast();
  const { user } = useAuth();
  const [date, setDate] = useState(ymdLocal());
  const [meta, setMeta] = useState({ today: ymdLocal(), editableFrom: '' });
  const [report, setReport] = useState(null);
  const [forms, setForms] = useState({ morning: blank('morning'), evening: blank('evening') });
  const [editing, setEditing] = useState({ morning: false, evening: false });
  const [busy, setBusy] = useState('');

  useEffect(() => {
    api
      .get('/bdm/mine', { params: { date } })
      .then(({ data }) => {
        setMeta({ today: data.today, editableFrom: data.editableFrom });
        setReport(data.report);
        setForms({ morning: toForm('morning', data.report?.morning), evening: toForm('evening', data.report?.evening) });
        setEditing({ morning: false, evening: false });
      })
      .catch((e) => toast(errMsg(e), 'error'));
  }, [date, toast]);

  const locked = meta.editableFrom && date < meta.editableFrom;
  const done = (part) => Boolean(report?.[part]?.submittedAt);

  const setField = (part, key) => (e) => setForms((f) => ({ ...f, [part]: { ...f[part], [key]: e.target.value } }));

  const save = async (part, e) => {
    e.preventDefault();
    const first = !done(part);
    if (first && !window.confirm(`Submit ${PARTS[part].title.toLowerCase()} for ${longDate(date)}?`)) return;
    setBusy(part);
    try {
      const body = { ...forms[part], date };
      const { data } = first ? await api.post(`/bdm/mine/${part}`, body) : await api.put(`/bdm/mine/${part}`, body);
      setReport(data.report);
      setForms((f) => ({ ...f, [part]: toForm(part, data.report[part]) }));
      setEditing((x) => ({ ...x, [part]: false }));
      toast(data.message);
    } catch (e2) {
      toast(errMsg(e2), 'error');
    } finally {
      setBusy('');
    }
  };

  const cancel = (part) => {
    setForms((f) => ({ ...f, [part]: toForm(part, report?.[part]) }));
    setEditing((x) => ({ ...x, [part]: false }));
  };

  const renderPart = (part) => {
    const cfg = PARTS[part];
    const isDone = done(part);
    const showForm = !isDone || editing[part];
    const morningLocked = part === 'morning' && done('evening'); // commitment can't change after the evening report
    const data = report?.[part];

    return (
      <section className={`card glass bdm-part ${part}`}>
        <div className="card-head">
          <h3><span className={`bdm-part-icon ${part}`}><Icon name={cfg.icon} size={16} /></span> {cfg.title}</h3>
          {isDone && !editing[part] && (
            <div className="bdm-actions">
              <span className="pill good"><Icon name="check" size={13} /> Submitted</span>
              {!locked && !morningLocked && (
                <button className="btn ghost sm" onClick={() => setEditing((x) => ({ ...x, [part]: true }))}><Icon name="edit" /> Edit</button>
              )}
            </div>
          )}
        </div>

        {part === 'evening' && !done('morning') && !isDone && (
          <div className="info-box" style={{ marginBottom: 12 }}>Morning commitment is not submitted for this day.</div>
        )}

        {!showForm ? (
          <>
            <div className="kpi-grid">
              {cfg.nums.map((f) => (
                <div key={f.key} className="kpi">
                  <b>{f.money ? inr(data[f.key]) : num(data[f.key])}</b>
                  <span>{f.label.replace(' (₹)', '')}</span>
                </div>
              ))}
            </div>
            {cfg.texts.map((f) =>
              data[f.key] ? (
                <div key={f.key} className="bdm-note" style={{ marginTop: 10 }}>
                  <div className="bdm-note-label">{f.label}</div>
                  <p>{data[f.key]}</p>
                </div>
              ) : null
            )}
            {morningLocked && <p className="muted small" style={{ marginTop: 10 }}>Locked – the evening report for this day is submitted.</p>}
          </>
        ) : (
          <form onSubmit={(e) => save(part, e)}>
            <fieldset disabled={locked} className="plain-fieldset">
              <div className="bdm-grid">
                {cfg.nums.map((f, i) => (
                  <label key={f.key}>
                    <span className="bdm-label"><span className="bdm-no">{i + 1}</span>{f.label}</span>
                    <input type="number" min="0" inputMode="numeric" value={forms[part][f.key]} onChange={setField(part, f.key)} placeholder="0" />
                    {f.plan && report?.morning && (
                      <small className="muted">Committed: {f.money ? inr(report.morning[f.plan]) : num(report.morning[f.plan])}</small>
                    )}
                  </label>
                ))}
              </div>
              {cfg.texts.map((f) => (
                <label key={f.key} className="mt">
                  {f.label}
                  <textarea rows={3} value={forms[part][f.key]} onChange={setField(part, f.key)} />
                </label>
              ))}
              {locked ? (
                <div className="error-box mt">Reports older than 7 days can't be submitted or changed.</div>
              ) : (
                <div className="form-actions mt">
                  {editing[part] && <button type="button" className="btn ghost lg" onClick={() => cancel(part)}>Cancel</button>}
                  <button className="btn primary lg grow" disabled={busy === part}>
                    {busy === part ? 'Saving…' : editing[part] ? 'Save changes' : `Submit ${cfg.title.toLowerCase()}`}
                  </button>
                </div>
              )}
            </fieldset>
          </form>
        )}
      </section>
    );
  };

  return (
    <div className="bdm-page">
      <div className="page-head">
        <div>
                  <h2>{ROLE_LABEL[user.role] || 'BDM'} daily report</h2>
          <p className="muted">{longDate(date)}</p>
        </div>
        <label className="date-inline">
          <Icon name="calendar" />
          <input type="date" value={date} max={meta.today} onChange={(e) => e.target.value && setDate(e.target.value)} />
        </label>
      </div>

      <div className="bdm-steps">
        <Step icon="sun" label="Morning commitment" done={done('morning')} />
        <span className="bdm-steps-line" />
        <Step icon="moon" label="Evening report" done={done('evening')} />
      </div>

      {done('morning') && done('evening') && !editing.morning && !editing.evening && (
        <section className="card glass">
          <div className="card-head"><h3><Icon name="chart" /> Committed vs achieved</h3></div>
          <BdmDetail report={report} />
        </section>
      )}

      {renderPart('morning')}
      {renderPart('evening')}
    </div>
  );
}

function Step({ icon, label, done }) {
  return (
    <div className={`bdm-step ${done ? 'done' : ''}`}>
      <span className="bdm-step-dot">{done ? <Icon name="check" size={14} /> : <Icon name={icon} size={14} />}</span>
      <span>{label}</span>
    </div>
  );
}
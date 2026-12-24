import Icon from './Icon';
import { inr, num } from '../utils/format';
import { COMPARE, MORNING_TEXT, EVENING_TEXT, pct } from '../utils/bdmFields';

const time = (d) => (d ? new Intl.DateTimeFormat('en-IN', { hour: '2-digit', minute: '2-digit' }).format(new Date(d)) : '');
const edited = (p) => p?.updatedAt && p?.submittedAt && new Date(p.updatedAt) - new Date(p.submittedAt) > 60000;

/** Committed (morning) vs achieved (evening) for one BDM day – used by admin and by the BDM */
export default function BdmDetail({ report: r }) {
  const m = r.morning || null;
  const e = r.evening || null;
  const val = (part, key, money) => {
    if (!part) return <span className="muted">—</span>;
    return money ? inr(part[key]) : num(part[key]);
  };

  return (
    <div className="bdm-detail">
      <div className="bdm-status">
        <StatusPill label="Morning commitment" part={m} />
        <StatusPill label="Evening report" part={e} />
      </div>

      <div className="cmp">
        <div className="cmp-row cmp-head">
          <span>Item</span>
          <span className="r">Committed</span>
          <span className="r">Achieved</span>
          <span>Achievement</span>
        </div>
        {COMPARE.map((c) => {
          const p = c.plan && m ? m[c.plan] : null;
          const a = c.actual && e ? e[c.actual] : null;
          const percent = !c.noPct && p != null && a != null ? pct(a, p) : null;
          return (
            <div key={c.label} className="cmp-row">
              <span className="cmp-label">
                {c.label}
                {c.hint && <small className="muted">{c.hint}</small>}
              </span>
              <span className="r">{c.plan ? val(m, c.plan, c.money) : <span className="muted">—</span>}</span>
              <span className="r b">{val(e, c.actual, c.money)}</span>
              <span className="cmp-pct">
                {percent != null ? (
                  <>
                    <span className="cmp-bar"><span className={percent >= 100 ? 'hit' : percent >= 60 ? 'mid' : 'low'} style={{ width: `${Math.min(percent, 100)}%` }} /></span>
                    <b className={percent >= 100 ? 'ok-text' : ''}>{percent}%</b>
                  </>
                ) : (
                  <span className="muted small">—</span>
                )}
              </span>
            </div>
          );
        })}
      </div>

      <div className="bdm-notes">
        {MORNING_TEXT.map((f) => (
          <Note key={f.key} icon="sun" label={f.label} text={m?.[f.key]} />
        ))}
        {EVENING_TEXT.map((f) => (
          <Note key={f.key} icon={f.key === 'challenges' ? 'alert' : 'calendar'} label={f.label} text={e?.[f.key]} warn={f.key === 'challenges'} />
        ))}
      </div>
    </div>
  );
}

function StatusPill({ label, part }) {
  return part?.submittedAt ? (
    <span className="pill good">
      <Icon name="check" size={13} /> {label} · {time(part.submittedAt)}
      {edited(part) && <small> (edited {time(part.updatedAt)})</small>}
    </span>
  ) : (
    <span className="pill low">{label} · not submitted</span>
  );
}

function Note({ icon, label, text, warn }) {
  if (!text) return null;
  return (
    <div className={`bdm-note ${warn ? 'warn' : ''}`}>
      <div className="bdm-note-label"><Icon name={icon} size={14} /> {label}</div>
      <p>{text}</p>
    </div>
  );
}
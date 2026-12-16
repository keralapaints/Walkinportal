import Icon from './Icon';
import { inr, num } from '../utils/format';

const fmtTime = (d) =>
  d ? new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(d)) : '';

/** "2026-12-16" -> "Wed, 16 Dec 2026" */
export const longDate = (ymd) => {
  if (!ymd) return '';
  const [y, m, d] = ymd.split('-').map(Number);
  return new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(y, m - 1, d));
};

/** Read-only view of one daily report – used by admin (Activity Reports) and the user (My Daily Report) */
export default function ReportDetail({ report: r }) {
  const edited = r.updatedAt && r.createdAt && new Date(r.updatedAt) - new Date(r.createdAt) > 60000;

  return (
    <div className="rd">
      {r.createdAt && (
        <div className="rd-meta">
          <Icon name="check" size={14} /> Submitted {fmtTime(r.createdAt)}
          {edited && <span className="pill tiny">Edited {fmtTime(r.updatedAt)}</span>}
        </div>
      )}

      <div className="rd-grid">
        <Block icon="tag" tone="violet" title="Bhadram products">
          <div className="rd-stats">
            <Stat v={r.bhadramProducts} l="Products introduced" />
            <Stat v={r.pendingEnquiries} l="Pending enquiries" />
          </div>
          {r.bhadramDetails && <Note>{r.bhadramDetails}</Note>}
        </Block>

        <Block icon="phone" tone="cyan" title="Painters / contractors called">
          <div className="rd-stats">
            <Stat v={r.paintersCalled} l="Painters" />
            <Stat v={r.contractorsCalled} l="Contractors" />
          </div>
        </Block>

        <Block icon="rupee" tone="pink" title="Token exchange">
          <div className="rd-stats">
            <Stat v={r.tokensExchanged} l="Tokens exchanged" />
            <Stat v={inr(r.tokenAmount)} l="Token amount" />
          </div>
        </Block>

        <Block icon="star" tone="gold" title="Points & Google reviews">
          <div className="rd-stats">
            <Stat v={r.pointUpdates} l="Point updates" />
            <Stat v={r.googleReviews} l="Google reviews" />
          </div>
          {r.pointDetails && <Note>{r.pointDetails}</Note>}
        </Block>
      </div>

      <People
        icon="user"
        tone="green"
        title="Registered contractors / painters"
        rows={r.registeredContractors || []}
        showType
        empty="No contractors or painters registered"
      />
      <People
        icon="list"
        tone="indigo"
        title="Referrals / leads collected"
        rows={r.referrals || []}
        showNote
        empty="No referrals collected"
      />

      {r.remarks && (
        <Block icon="edit" tone="indigo" title="Remarks">
          <Note>{r.remarks}</Note>
        </Block>
      )}
    </div>
  );
}

function Block({ icon, tone, title, children }) {
  return (
    <section className={`rd-block tone-${tone}`}>
      <div className="rd-block-head">
        <span className="rd-icon"><Icon name={icon} size={15} /></span>
        <h4>{title}</h4>
      </div>
      {children}
    </section>
  );
}

function Stat({ v, l }) {
  return (
    <div className="rd-stat">
      <b>{typeof v === 'number' ? num(v) : v || 0}</b>
      <span>{l}</span>
    </div>
  );
}

function Note({ children }) {
  return <p className="rd-note">{children}</p>;
}

function People({ icon, tone, title, rows, showType, showNote, empty }) {
  return (
    <section className={`rd-block tone-${tone}`}>
      <div className="rd-block-head">
        <span className="rd-icon"><Icon name={icon} size={15} /></span>
        <h4>{title}</h4>
        <span className="pill tiny">{rows.length}</span>
      </div>
      {rows.length ? (
        <div className={`rd-people ${showType ? 'with-type' : ''} ${showNote ? 'with-note' : ''}`}>
          <div className="rd-row rd-row-head">
            <span>#</span>
            <span>Name</span>
            {showType && <span>Type</span>}
            <span>Phone</span>
            <span>Place</span>
            {showNote && <span>Note</span>}
          </div>
          {rows.map((p, i) => (
            <div key={i} className="rd-row">
              <span className="muted">{i + 1}</span>
              <span className="b">{p.name || '—'}</span>
              {showType && <span><span className={`pill tiny ${p.type === 'Contractor' ? 'violet' : ''}`}>{p.type}</span></span>}
              <span>{p.phone ? <a href={`tel:${p.phone}`}>{p.phone}</a> : <span className="muted">—</span>}</span>
              <span>{p.place || <span className="muted">—</span>}</span>
              {showNote && <span className="muted">{p.note || '—'}</span>}
            </div>
          ))}
        </div>
      ) : (
        <div className="rd-empty">{empty}</div>
      )}
    </section>
  );
}
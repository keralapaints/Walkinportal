import { useEffect, useMemo, useState } from 'react';
import api, { errMsg } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLookups } from './FilterBar';
import { dt, dtLocalValue } from '../utils/format';
import Icon from './Icon';

const CUSTOMER_TYPES = ['Retail', 'Painter', 'Contractor', 'Dealer', 'Other'];
const PURPOSES = ['Purchase', 'Enquiry', 'Estimation', 'Shade / Colour Selection', 'Complaint', 'Other'];

const blank = () => ({
  outlet: '',
  visitDate: dtLocalValue(),
  phone: '',
  customerName: '',
  location: '',
  customerType: 'Retail',
  source: '',
  sourceDetail: '',
  purpose: 'Enquiry',
  purchased: false,
  billAmount: '',
  gmbReviewed: false,
  gmbReviewName: '',
  gmbRating: '',
  notes: '',
});

export default function WalkInForm({ initial, onSaved, submitLabel = 'Save walk-in' }) {
  const { isAdmin } = useAuth();
  const { outlets, sources } = useLookups();
  const [f, setF] = useState(() =>
    initial
      ? {
          ...blank(),
          ...initial,
          outlet: initial.outlet?._id || initial.outlet || '',
          source: initial.source?._id || initial.source || '',
          visitDate: dtLocalValue(initial.visitDate),
          billAmount: initial.billAmount || '',
          gmbRating: initial.gmbRating || '',
        }
      : blank()
  );
  const [lookup, setLookup] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e?.target ? (e.target.type === 'checkbox' ? e.target.checked : e.target.value) : e }));
  const activeSources = useMemo(() => sources.filter((s) => s.active || s._id === f.source), [sources, f.source]);
  const src = sources.find((s) => s._id === f.source);

  // Repeat-customer lookup by phone
  useEffect(() => {
    const p = f.phone.replace(/\D/g, '');
    if (initial || p.length < 10) {
      setLookup(null);
      return undefined;
    }
    const t = setTimeout(() => {
      api.get('/walkins/lookup', { params: { phone: p } }).then((r) => {
        setLookup(r.data.found ? r.data : null);
        if (r.data.found) {
          setF((x) => ({
            ...x,
            customerName: x.customerName || r.data.customerName,
            location: x.location || r.data.location || '',
            customerType: r.data.customerType || x.customerType,
          }));
        }
      }).catch(() => {});
    }, 400);
    return () => clearTimeout(t);
  }, [f.phone, initial]);

  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    if (!f.source) return setErr('Please select how the customer came');
    if (isAdmin && !f.outlet) return setErr('Please select the outlet');
    setBusy(true);
    try {
      const body = {
        ...f,
        visitDate: new Date(f.visitDate).toISOString(),
        billAmount: f.purchased ? Number(f.billAmount || 0) : 0,
        gmbRating: f.gmbReviewed && f.gmbRating ? Number(f.gmbRating) : undefined,
      };
      if (!isAdmin) delete body.outlet;
      const res = initial ? await api.put(`/walkins/${initial._id}`, body) : await api.post('/walkins', body);
      onSaved?.(res.data);
      if (!initial) {
        setF((x) => ({ ...blank(), outlet: x.outlet }));
        setLookup(null);
      }
    } catch (e2) {
      setErr(errMsg(e2));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="walkin-form" onSubmit={submit}>
      <div className="form-grid">
        {isAdmin && (
          <label>Outlet *
            <select value={f.outlet} onChange={set('outlet')} required>
              <option value="">Select outlet</option>
              {outlets.filter((o) => o.active || o._id === f.outlet).map((o) => <option key={o._id} value={o._id}>{o.name}</option>)}
            </select>
          </label>
        )}
        <label>Visit date & time
          <input type="datetime-local" value={f.visitDate} onChange={set('visitDate')} max={dtLocalValue()} required />
        </label>
        <label>Mobile number
          <input type="tel" inputMode="numeric" value={f.phone} onChange={set('phone')} placeholder="10-digit mobile" maxLength={15} />
        </label>
        <label>Customer name *
          <input value={f.customerName} onChange={set('customerName')} required placeholder="Full name" />
        </label>
        <label>Place / Location
          <input value={f.location} onChange={set('location')} placeholder="e.g. Aluva" />
        </label>
      </div>

      {lookup && (
        <div className="info-box">
          <Icon name="repeat" /> <b>Repeat customer</b> — {lookup.visits} earlier visit{lookup.visits > 1 ? 's' : ''}, last on {dt(lookup.lastVisit)} at {lookup.lastOutlet}.
          {lookup.alreadyReviewed && <span className="pill good" style={{ marginLeft: 8 }}>Already reviewed on Google</span>}
        </div>
      )}

      <div className="field-block">
        <div className="field-label">Customer type</div>
        <div className="chips">
          {CUSTOMER_TYPES.map((t) => (
            <button type="button" key={t} className={`chip ${f.customerType === t ? 'active' : ''}`} onClick={() => set('customerType')(t)}>{t}</button>
          ))}
        </div>
      </div>

      <div className="form-grid">
        <label>How did the customer come? *
          <select value={f.source} onChange={set('source')} required className="big-select">
            <option value="">Select source</option>
            {activeSources.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
          </select>
        </label>
        {src?.requiresDetail && (
          <label>{src.detailLabel || 'Details'} *
            <input value={f.sourceDetail} onChange={set('sourceDetail')} required placeholder={src.detailLabel} />
          </label>
        )}
        <label>Purpose of visit
          <select value={f.purpose} onChange={set('purpose')}>
            {PURPOSES.map((p) => <option key={p}>{p}</option>)}
          </select>
        </label>
      </div>

      <div className="toggle-cards">
        <div className={`toggle-card ${f.purchased ? 'on green' : ''}`}>
          <label className="switch-row">
            <input type="checkbox" checked={f.purchased} onChange={set('purchased')} />
            <span className="switch" />
            <span><b>Purchased</b><small>Customer bought something</small></span>
          </label>
          {f.purchased && (
            <label>Bill amount (₹)
              <input type="number" min="0" inputMode="numeric" value={f.billAmount} onChange={set('billAmount')} placeholder="0" />
            </label>
          )}
        </div>

        <div className={`toggle-card ${f.gmbReviewed ? 'on gold' : ''}`}>
          <label className="switch-row">
            <input type="checkbox" checked={f.gmbReviewed} onChange={set('gmbReviewed')} />
            <span className="switch" />
            <span><b>Google (GMB) review done</b><small>Customer posted a review</small></span>
          </label>
          {f.gmbReviewed && (
            <div className="form-grid tight">
              <label>Name shown on Google
                <input value={f.gmbReviewName} onChange={set('gmbReviewName')} placeholder="To verify review" />
              </label>
              <div>
                <div className="field-label">Rating</div>
                <div className="stars">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button type="button" key={n} className={Number(f.gmbRating) >= n ? 'on' : ''} onClick={() => set('gmbRating')(n)} aria-label={`${n} star`}>★</button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <label>Notes
        <textarea rows={2} value={f.notes} onChange={set('notes')} placeholder="Products asked, follow-up etc." />
      </label>

      {err && <div className="error-box">{err}</div>}
      <button className="btn primary block lg" disabled={busy}>{busy ? 'Saving…' : submitLabel}</button>
    </form>
  );
}

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import WalkInForm from '../components/WalkInForm';
import Icon from '../components/Icon';
import { dt, num } from '../utils/format';

export default function NewWalkIn() {
  const { user, isAdmin } = useAuth();
  const toast = useToast();
  const [last, setLast] = useState(null);
  const [today, setToday] = useState(null);
  const [formKey, setFormKey] = useState(0);
  const [reviewLink, setReviewLink] = useState(user.outlet?.gmbReviewLink || '');

  const loadToday = () =>
    api.get('/analytics/overview', { params: { range: 'today' } }).then((r) => setToday(r.data.summary)).catch(() => {});
  useEffect(() => {
    loadToday();
  }, []);

  const onSaved = async (w) => {
    toast(`Walk-in saved for ${w.customerName}`);
    setLast(w);
    setFormKey((k) => k + 1);
    loadToday();
    if (isAdmin) {
      const o = await api.get('/outlets').then((r) => r.data.find((x) => x._id === w.outlet?._id));
      setReviewLink(o?.gmbReviewLink || '');
    }
  };

  const markReviewed = async () => {
    const r = await api.patch(`/walkins/${last._id}/review`, { gmbReviewed: true });
    setLast(r.data);
    loadToday();
    toast('Marked as reviewed ★');
  };

  const waPhone = last?.phone ? (last.phone.length === 10 ? `91${last.phone}` : last.phone.replace('+', '')) : '';
  const waText = encodeURIComponent(
    `Hi ${last?.customerName || ''}, thank you for visiting ${last?.outlet?.name || 'our outlet'}! 🙏\nWe'd love your feedback – please leave us a quick Google review:\n${reviewLink}`
  );

  return (
    <div className="new-walkin">
      <div className="page-head">
        <div>
          <h2>New walk-in</h2>
          <p className="muted">{isAdmin ? 'Entering as admin – choose the outlet' : user.outlet?.name}</p>
        </div>
        {today && (
          <div className="today-pills">
            <span className="pill big">Today: <b>{num(today.walkins)}</b> walk-ins</span>
            <span className="pill big gold">★ <b>{num(today.reviews)}</b> reviews</span>
          </div>
        )}
      </div>

      <div className="grid-2-1">
        <section className="card glass">
          <WalkInForm key={formKey} onSaved={onSaved} />
        </section>

        <aside className="card glass sticky-side">
          {last ? (
            <>
              <div className="success-head"><Icon name="check" /> Saved</div>
              <h3>{last.customerName}</h3>
              <p className="muted small">{dt(last.visitDate)} · {last.source?.name}</p>
              {last.gmbReviewed ? (
                <div className="pill good big">★ Google review recorded</div>
              ) : (
                <>
                  <p>Ask the customer for a Google review before they leave:</p>
                  {reviewLink ? (
                    <>
                      <img className="qr" alt="Review QR" src={`https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=8&data=${encodeURIComponent(reviewLink)}`} />
                      <div className="btn-col">
                        {waPhone && (
                          <a className="btn green block" target="_blank" rel="noreferrer" href={`https://wa.me/${waPhone}?text=${waText}`}>Send review link on WhatsApp</a>
                        )}
                        <a className="btn ghost block" target="_blank" rel="noreferrer" href={reviewLink}><Icon name="link" /> Open review page</a>
                      </div>
                    </>
                  ) : (
                    <p className="muted small">No Google review link set for this outlet. {isAdmin ? <Link to="/outlets">Add it in Outlets</Link> : 'Ask admin to add it.'}</p>
                  )}
                  <button className="btn gold block" onClick={markReviewed}>★ Customer has reviewed – mark done</button>
                </>
              )}
            </>
          ) : (
            <div className="tips">
              <h3>Quick tips</h3>
              <ul>
                <li>Enter the mobile number first – repeat customers auto-fill.</li>
                <li>Always choose <b>how they came</b> – this drives the source analytics.</li>
                <li>After saving, show the QR or send the WhatsApp link to collect a Google review.</li>
                <li>Missed it? Mark reviews later from the <Link to="/walkins">Walk-in Register</Link>.</li>
              </ul>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

import Icon from './Icon';

export default function StatCard({ label, value, sub, delta, icon, tone = 'indigo' }) {
  const up = delta > 0;
  const flat = !delta;
  return (
    <div className={`stat glass tone-${tone}`}>
      <div className="stat-top">
        <span className="stat-icon"><Icon name={icon} /></span>
        {delta !== undefined && (
          <span className={`delta ${flat ? 'flat' : up ? 'up' : 'down'}`} title="vs previous period of same length">
            {flat ? '—' : `${up ? '▲' : '▼'} ${Math.abs(delta)}%`}
          </span>
        )}
      </div>
      <div className="stat-value">{value}</div>
      <div className="stat-label">{label}</div>
      {sub && <div className="stat-sub">{sub}</div>}
    </div>
  );
}

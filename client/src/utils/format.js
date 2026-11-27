export const num = (n) => new Intl.NumberFormat('en-IN').format(n || 0);
export const inr = (n) => '₹' + new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(n || 0);
export const inrShort = (n) => {
  const v = n || 0;
  if (v >= 1e7) return `₹${(v / 1e7).toFixed(2)} Cr`;
  if (v >= 1e5) return `₹${(v / 1e5).toFixed(2)} L`;
  if (v >= 1e3) return `₹${(v / 1e3).toFixed(1)} K`;
  return inr(v);
};
export const dt = (d) =>
  d ? new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(d)) : '';
export const dShort = (ymd) => {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short' }).format(new Date(y, m - 1, d));
};
export const ymdLocal = (d = new Date()) => {
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return z.toISOString().slice(0, 10);
};
/** value for <input type="datetime-local"> */
export const dtLocalValue = (d = new Date()) => {
  const z = new Date(new Date(d).getTime() - new Date(d).getTimezoneOffset() * 60000);
  return z.toISOString().slice(0, 16);
};

/**
 * All dates coming from the UI are plain YYYY-MM-DD strings in the business timezone (IST by default).
 * We convert them to exact UTC instants so "today" means today in Kerala, not in UTC.
 */
const OFFSET = () => process.env.TZ_OFFSET || '+05:30';
const TZ = () => process.env.APP_TIMEZONE || 'Asia/Kolkata';

const isYMD = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);

function startOfDay(ymd) {
  return new Date(`${ymd}T00:00:00.000${OFFSET()}`);
}
function endOfDay(ymd) {
  return new Date(`${ymd}T23:59:59.999${OFFSET()}`);
}

/** YYYY-MM-DD of "now" in business TZ */
function todayYMD() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ(), year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

function addDays(ymd, n) {
  const d = new Date(`${ymd}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/**
 * Accepts ?range=today|7d|30d|90d|this_month|custom  &from=YYYY-MM-DD&to=YYYY-MM-DD
 * Defaults to last 30 days. Returns { from, to, fromYMD, toYMD, days, prevFrom, prevTo }
 */
function resolveRange(query = {}) {
  const today = todayYMD();
  let fromYMD;
  let toYMD = today;

  switch (query.range) {
    case 'today':
      fromYMD = today;
      break;
    case 'yesterday':
      fromYMD = addDays(today, -1);
      toYMD = fromYMD;
      break;
    case '7d':
      fromYMD = addDays(today, -6);
      break;
    case '90d':
      fromYMD = addDays(today, -89);
      break;
    case 'this_month':
      fromYMD = `${today.slice(0, 7)}-01`;
      break;
    case 'custom':
    default:
      if (isYMD(query.from) || isYMD(query.to)) {
        fromYMD = isYMD(query.from) ? query.from : addDays(today, -29);
        toYMD = isYMD(query.to) ? query.to : today;
      } else {
        fromYMD = addDays(today, -29); // 30d default
      }
  }

  if (fromYMD > toYMD) [fromYMD, toYMD] = [toYMD, fromYMD];

  const from = startOfDay(fromYMD);
  const to = endOfDay(toYMD);
  const days = Math.round((startOfDay(toYMD) - from) / 86400000) + 1;

  // Previous period of the same length – used for "vs previous period" % change
  const prevToYMD = addDays(fromYMD, -1);
  const prevFromYMD = addDays(prevToYMD, -(days - 1));

  return {
    from,
    to,
    fromYMD,
    toYMD,
    days,
    prevFrom: startOfDay(prevFromYMD),
    prevTo: endOfDay(prevToYMD),
  };
}

module.exports = { resolveRange, todayYMD, addDays, startOfDay, endOfDay, TZ };

const router = require('express').Router();
const mongoose = require('mongoose');
const BdmReport = require('../models/BdmReport');
const User = require('../models/User');
const { protect, adminOnly, allowRoles } = require('../middleware/auth');
const { resolveRange, todayYMD, addDays } = require('../utils/dateRange');

router.use(protect);

const PARTS = {
  morning: {
    label: 'Morning commitment',
    num: ['totalSitesPlanned', 'newSitesPlanned', 'buildersArchitectsPlanned', 'dealersPaintersPlanned', 'quotationFollowups', 'pendingLeadsFollowup', 'expectedSalesValue'],
    text: ['targetCommitment', 'expectedBusiness'],
  },
  evening: {
    label: 'Evening report',
    num: ['totalSitesVisited', 'newSitesGenerated', 'buildersArchitectsVisited', 'dealersPaintersVisited', 'quotationsGiven', 'quotationsFollowedUp', 'ordersConfirmed', 'totalBusinessGenerated', 'pendingLeads'],
    text: ['tomorrowPlan', 'challenges'],
  },
};
const EDIT_DAYS_BACK = 7;

const isYMD = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
const toNum = (v) => Math.max(0, Number(v) || 0);

/** Validates :part and the date. Returns { part, date } or null after sending an error. */
function check(req, res) {
  const { part } = req.params;
  if (!PARTS[part]) {
    res.status(400).json({ message: 'Unknown report type' });
    return null;
  }
  const body = req.body || {};
  const date = isYMD(body.date) ? body.date : todayYMD();
  const today = todayYMD();
  if (date > today) {
    res.status(400).json({ message: 'Cannot submit a report for a future date' });
    return null;
  }
  if (date < addDays(today, -EDIT_DAYS_BACK)) {
    res.status(400).json({ message: `Reports older than ${EDIT_DAYS_BACK} days cannot be changed` });
    return null;
  }
  return { part, date };
}

function fields(part, body = {}) {
  const out = {};
  PARTS[part].num.forEach((k) => (out[k] = toNum(body[k])));
  PARTS[part].text.forEach((k) => (out[k] = String(body[k] ?? '').trim()));
  return out;
}

/* ---------------- BDM: my reports ---------------- */

// GET /api/bdm/mine?date=YYYY-MM-DD
router.get('/mine', allowRoles('bdm'), async (req, res) => {
  const date = isYMD(req.query.date) ? req.query.date : todayYMD();
  const report = await BdmReport.findOne({ user: req.user._id, date }).lean();
  res.json({ date, report, today: todayYMD(), editableFrom: addDays(todayYMD(), -EDIT_DAYS_BACK) });
});

// POST /api/bdm/mine/morning | /api/bdm/mine/evening  – submit (only once per day)
router.post('/mine/:part', allowRoles('bdm'), async (req, res) => {
  const ok = check(req, res);
  if (!ok) return;
  const { part, date } = ok;

  const existing = await BdmReport.findOne({ user: req.user._id, date });
  if (existing?.[part]?.submittedAt) {
    return res.status(409).json({ message: `${PARTS[part].label} for this date is already submitted. Use "Edit" to change it.` });
  }
  const now = new Date();
  const report = await BdmReport.findOneAndUpdate(
    { user: req.user._id, date },
    { $set: { [part]: { ...fields(part, req.body), submittedAt: now, updatedAt: now } }, $setOnInsert: { user: req.user._id, date } },
    { new: true, upsert: true, runValidators: true }
  );
  res.status(201).json({ message: `${PARTS[part].label} submitted`, report });
});

// PUT /api/bdm/mine/morning | /api/bdm/mine/evening  – edit an already submitted part
router.put('/mine/:part', allowRoles('bdm'), async (req, res) => {
  const ok = check(req, res);
  if (!ok) return;
  const { part, date } = ok;

  const report = await BdmReport.findOne({ user: req.user._id, date });
  if (!report?.[part]?.submittedAt) return res.status(404).json({ message: `${PARTS[part].label} is not submitted yet` });
  if (part === 'morning' && report.evening?.submittedAt) {
    return res.status(400).json({ message: 'Morning commitment is locked after the evening report is submitted' });
  }
  report[part] = { ...fields(part, req.body), submittedAt: report[part].submittedAt, updatedAt: new Date() };
  await report.save();
  res.json({ message: `${PARTS[part].label} updated`, report });
});

/* ---------------- Admin ---------------- */

// GET /api/bdm/users – all BDM users (for the filter dropdown)
router.get('/users', adminOnly, async (_req, res) => {
  res.json(await User.find({ role: 'bdm' }).select('name email phone active').sort({ name: 1 }));
});

// GET /api/bdm/summary?range=&from=&to=&user=
router.get('/summary', adminOnly, async (req, res) => {
  const range = resolveRange(req.query);
  const match = { date: { $gte: range.fromYMD, $lte: range.toYMD } };
  if (mongoose.isValidObjectId(req.query.user)) match.user = new mongoose.Types.ObjectId(req.query.user);

  const sums = {};
  ['morning', 'evening'].forEach((p) => PARTS[p].num.forEach((k) => (sums[k] = { $sum: `$${p}.${k}` })));
  const agg = await BdmReport.aggregate([
    { $match: match },
    {
      $group: {
        _id: '$user',
        morningDays: { $sum: { $cond: [{ $ifNull: ['$morning.submittedAt', false] }, 1, 0] } },
        eveningDays: { $sum: { $cond: [{ $ifNull: ['$evening.submittedAt', false] }, 1, 0] } },
        lastDate: { $max: '$date' },
        ...sums,
      },
    },
  ]);

  const users = await User.find(match.user ? { _id: match.user } : { role: 'bdm' }).select('name active').sort({ name: 1 }).lean();
  const byUser = Object.fromEntries(agg.map((a) => [String(a._id), a]));
  const keys = [...PARTS.morning.num, ...PARTS.evening.num, 'morningDays', 'eveningDays'];

  const rows = users.map((u) => {
    const a = byUser[String(u._id)] || {};
    return { userId: u._id, name: u.name, active: u.active, lastDate: a.lastDate || null, ...Object.fromEntries(keys.map((k) => [k, a[k] || 0])) };
  });
  const totals = Object.fromEntries(keys.map((k) => [k, rows.reduce((t, r) => t + r[k], 0)]));

  res.json({ range: { from: range.fromYMD, to: range.toYMD, days: range.days }, rows, totals });
});

// GET /api/bdm?range=&from=&to=&user=  – daily reports, newest first
router.get('/', adminOnly, async (req, res) => {
  const range = resolveRange(req.query);
  const filter = { date: { $gte: range.fromYMD, $lte: range.toYMD } };
  if (mongoose.isValidObjectId(req.query.user)) filter.user = req.query.user;
  res.json(await BdmReport.find(filter).sort({ date: -1, updatedAt: -1 }).limit(500).populate('user', 'name').lean());
});

// GET /api/bdm/export – CSV
router.get('/export', adminOnly, async (req, res) => {
  const range = resolveRange(req.query);
  const filter = { date: { $gte: range.fromYMD, $lte: range.toYMD } };
  if (mongoose.isValidObjectId(req.query.user)) filter.user = req.query.user;
  const reports = await BdmReport.find(filter).sort({ date: -1 }).populate('user', 'name').lean();

  const esc = (v) => {
    const s = v === undefined || v === null ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const header = [
    'Date', 'BDM',
    'Total Sites Planned', 'New Sites Planned', 'Builders/Architects Planned', 'Dealers/Painters Planned', 'Quotation Follow-ups Planned',
    'Pending Leads Follow-up', 'Expected Sales Value', "Today's Target & Commitment", 'Expected Business',
    'Total Sites Visited', 'New Sites Generated', 'Builders/Architects Visited', 'Dealers/Painters Visited', 'Quotations Given',
    'Quotations Followed Up', 'Orders Confirmed', 'Total Business Generated', 'Pending Leads', "Tomorrow's Plan", 'Challenges / Support Required',
  ];
  const lines = reports.map((r) => {
    const m = r.morning || {};
    const e = r.evening || {};
    return [
      r.date, r.user?.name,
      ...PARTS.morning.num.map((k) => (r.morning ? m[k] : '')), m.targetCommitment, m.expectedBusiness,
      ...PARTS.evening.num.map((k) => (r.evening ? e[k] : '')), e.tomorrowPlan, e.challenges,
    ].map(esc).join(',');
  });
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="bdm-reports-${range.fromYMD}-to-${range.toYMD}.csv"`);
  res.send('\uFEFF' + [header.join(','), ...lines].join('\n'));
});

module.exports = router;
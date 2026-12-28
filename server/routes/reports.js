const router = require('express').Router();
const mongoose = require('mongoose');
const DailyReport = require('../models/DailyReport');
const Lead = require('../models/Lead');
const User = require('../models/User');
const WalkIn = require('../models/WalkIn');
const { protect, adminOnly, reportAccess } = require('../middleware/auth');
const { resolveRange, todayYMD, addDays, startOfDay, endOfDay } = require('../utils/dateRange');

router.use(protect, reportAccess);

const NUM_FIELDS = [
  // business activities
  'paintersCalled', 'contractorsCalled', 'builderVisits', 'newSites', 'siteVisits', 'customerWalkins', 'customerSiteVisits', 'quotationsGiven',
  // bhadram
  'bhadramProducts', 'pendingEnquiries',
  // colourful kerala mission
  'ckmSurveys', 'ckmQuotations', 'ckmOrders',
  // tokens
  'tokensExchanged', 'tokenAmount',
  // business performance
  'todaySale', 'googleReviews', 'complaintsResolved', 'pendingComplaints',
  // commercial
  'discountGiven',
  'pointUpdates',
];
const TEXT_FIELDS = ['bhadramDetails', 'pointDetails', 'remarks'];
const EDIT_DAYS_BACK = 7; // users can fill / correct reports up to 7 days old

const isYMD = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
const toNum = (v) => Math.max(0, Number(v) || 0);
const cleanRows = (rows, keys) =>
  (Array.isArray(rows) ? rows : [])
    .map((r) => Object.fromEntries(keys.map((k) => [k, String(r?.[k] ?? '').trim()])))
    .filter((r) => r.name || r.phone);

/** Lead call-status counts for a list of users: { userId: { total, Pending: n, Interested: n, ... } } */
async function leadStats(userIds) {
  const rows = await Lead.aggregate([
    { $match: { assignedTo: { $in: userIds.map((id) => new mongoose.Types.ObjectId(String(id))) } } },
    { $group: { _id: { u: '$assignedTo', s: '$callStatus' }, n: { $sum: 1 } } },
  ]);
  const out = {};
  rows.forEach((r) => {
    const u = String(r._id.u);
    out[u] ||= { total: 0 };
    out[u][r._id.s] = r.n;
    out[u].total += r.n;
  });
  return out;
}

/** Walk-ins logged in the walk-in register for an outlet on one day (used to pre-fill the report) */
async function walkinStats(outletId, date) {
  if (!outletId) return { count: 0, sales: 0 };
  const [row] = await WalkIn.aggregate([
    { $match: { outlet: new mongoose.Types.ObjectId(String(outletId)), visitDate: { $gte: startOfDay(date), $lte: endOfDay(date) } } },
    { $group: { _id: null, count: { $sum: 1 }, sales: { $sum: { $ifNull: ['$billAmount', 0] } } } },
  ]);
  return { count: row?.count || 0, sales: row?.sales || 0 };
}

/* ---------------- User: my report ---------------- */

// GET /api/reports/mine?date=YYYY-MM-DD
router.get('/mine', async (req, res) => {
  const date = isYMD(req.query.date) ? req.query.date : todayYMD();
  const report = await DailyReport.findOne({ user: req.user._id, date }).lean();
  const stats = (await leadStats([req.user._id]))[String(req.user._id)] || { total: 0 };
  const walkins = await walkinStats(req.user.outlet?._id || req.user.outlet, date);
  res.json({ date, report, leadStats: stats, walkins, editableFrom: addDays(todayYMD(), -EDIT_DAYS_BACK), today: todayYMD() });
});

/** Checks the date in the body. Returns the date, or null after sending an error. */
function reportDate(req, res) {
  const body = req.body || {};
  const date = isYMD(body.date) ? body.date : todayYMD();
  const today = todayYMD();
  if (date > today) {
    res.status(400).json({ message: 'Cannot submit a report for a future date' });
    return null;
  }
  if (req.user.role !== 'admin' && date < addDays(today, -EDIT_DAYS_BACK)) {
    res.status(400).json({ message: `Reports older than ${EDIT_DAYS_BACK} days cannot be changed` });
    return null;
  }
  return date;
}

/** Cleans the form fields from the body */
function reportFields(req) {
  const body = req.body || {};
  const data = { outlet: req.user.outlet?._id || req.user.outlet };
  NUM_FIELDS.forEach((k) => (data[k] = toNum(body[k])));
  TEXT_FIELDS.forEach((k) => (data[k] = String(body[k] ?? '').trim()));
  data.registeredContractors = cleanRows(body.registeredContractors, ['name', 'phone', 'place', 'type']).map((r) => ({
    ...r,
    type: r.type === 'Contractor' ? 'Contractor' : 'Painter',
  }));
  data.referrals = cleanRows(body.referrals, ['name', 'phone', 'place', 'note']);
  data.painterCommissions = (Array.isArray(body.painterCommissions) ? body.painterCommissions : [])
    .map((c) => ({ painter: String(c?.painter ?? '').trim(), billNo: String(c?.billNo ?? '').trim(), amount: toNum(c?.amount) }))
    .filter((c) => c.painter || c.billNo || c.amount);
  return data;
}

// POST /api/reports/mine  – submit the report for a date (only ONE per user per day)
router.post('/mine', async (req, res) => {
  const date = reportDate(req, res);
  if (!date) return;
  if (await DailyReport.exists({ user: req.user._id, date })) {
    return res.status(409).json({ message: 'You have already submitted the report for this date. Use "Edit report" to change it.' });
  }
  try {
    const report = await DailyReport.create({ ...reportFields(req), user: req.user._id, date });
    res.status(201).json({ message: 'Report submitted', report });
  } catch (e) {
    if (e.code === 11000) return res.status(409).json({ message: 'Report for this date is already submitted' });
    throw e;
  }
});

// PUT /api/reports/mine  – edit an already submitted report
router.put('/mine', async (req, res) => {
  const date = reportDate(req, res);
  if (!date) return;
  const report = await DailyReport.findOne({ user: req.user._id, date });
  if (!report) return res.status(404).json({ message: 'No report submitted for this date yet' });
  Object.assign(report, reportFields(req));
  await report.save();
  res.json({ message: 'Report updated', report });
});

/* ---------------- Admin ---------------- */

// GET /api/reports/users – users who have the report enabled (for the filter dropdown)
router.get('/users', adminOnly, async (_req, res) => {
  res.json(await User.find({ reportEnabled: true }).select('name email outlet active').populate('outlet', 'name').sort({ name: 1 }));
});

// GET /api/reports/summary?range=7d|30d|this_month|custom&from=&to=&user=
router.get('/summary', adminOnly, async (req, res) => {
  const range = resolveRange(req.query);
  const match = { date: { $gte: range.fromYMD, $lte: range.toYMD } };
  if (mongoose.isValidObjectId(req.query.user)) match.user = new mongoose.Types.ObjectId(req.query.user);

  const sums = Object.fromEntries(NUM_FIELDS.map((k) => [k, { $sum: `$${k}` }]));
  const agg = await DailyReport.aggregate([
    { $match: match },
    {
      $group: {
        _id: '$user',
        days: { $sum: 1 },
        ...sums,
        registeredContractors: { $sum: { $size: { $ifNull: ['$registeredContractors', []] } } },
        referrals: { $sum: { $size: { $ifNull: ['$referrals', []] } } },
        painterCommission: { $sum: { $sum: { $ifNull: ['$painterCommissions.amount', []] } } },
        lastDate: { $max: '$date' },
      },
    },
  ]);

  // include every report-enabled user, even if they submitted nothing
  const userFilter = match.user ? { _id: match.user } : { reportEnabled: true };
  const users = await User.find(userFilter).select('name outlet active').populate('outlet', 'name').lean();
  const byUser = Object.fromEntries(agg.map((a) => [String(a._id), a]));
  const leads = await leadStats(users.map((u) => u._id));
  const EXTRA = ['registeredContractors', 'referrals', 'painterCommission'];

  const rows = users
    .map((u) => {
      const a = byUser[String(u._id)] || {};
      const l = leads[String(u._id)] || { total: 0 };
      return {
        userId: u._id,
        name: u.name,
        outlet: u.outlet?.name,
        active: u.active,
        days: a.days || 0,
        lastDate: a.lastDate || null,
        ...Object.fromEntries([...NUM_FIELDS, ...EXTRA].map((k) => [k, a[k] || 0])),
        leads: { ...l, called: l.total - (l.Pending || 0) },
      };
    })
    .sort((a, b) => b.days - a.days || a.name.localeCompare(b.name));

  const totals = rows.reduce(
    (t, r) => {
      [...NUM_FIELDS, ...EXTRA, 'days'].forEach((k) => (t[k] = (t[k] || 0) + r[k]));
      t.leadsTotal = (t.leadsTotal || 0) + r.leads.total;
      t.leadsCalled = (t.leadsCalled || 0) + r.leads.called;
      return t;
    },
    {}
  );

  res.json({ range: { from: range.fromYMD, to: range.toYMD, days: range.days }, rows, totals, statuses: Lead.CALL_STATUSES });
});

// GET /api/reports?range=&from=&to=&user=  – individual daily reports (newest first)
router.get('/', adminOnly, async (req, res) => {
  const range = resolveRange(req.query);
  const filter = { date: { $gte: range.fromYMD, $lte: range.toYMD } };
  if (mongoose.isValidObjectId(req.query.user)) filter.user = req.query.user;
  const reports = await DailyReport.find(filter)
    .sort({ date: -1, updatedAt: -1 })
    .limit(500)
    .populate('user', 'name')
    .populate('outlet', 'name')
    .lean();
  res.json(reports);
});

// GET /api/reports/export?... – CSV of daily reports
router.get('/export', adminOnly, async (req, res) => {
  const range = resolveRange(req.query);
  const filter = { date: { $gte: range.fromYMD, $lte: range.toYMD } };
  if (mongoose.isValidObjectId(req.query.user)) filter.user = req.query.user;
  const reports = await DailyReport.find(filter).sort({ date: -1 }).populate('user', 'name').populate('outlet', 'name').lean();

  const esc = (v) => {
    const s = v === undefined || v === null ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const header = [
    'Date', 'User', 'Outlet',
    'Painter Follow-up', 'Contractors Called', 'Builder/Contractor/Architect Visits', 'New Sites Identified', 'Site Visits Completed',
    'Customer Walk-ins', 'Direct Customer Site Visits', 'Quotations Given',
    'Bhadram Products', 'Bhadram Details', 'Pending Enquiries',
    'CKM Site Surveys', 'CKM Quotations', 'CKM Orders Confirmed',
    'Tokens Exchanged', 'Token Amount',
    "Today's Sale", 'Google Reviews', 'Complaints Resolved', 'Pending Complaints',
    'Total Discount Given', 'Painter Commission Total', 'Painter Commissions (painter / bill no / amount)',
    'New Painters / Contractors Added', 'Point Updates', 'Point Details', 'Referrals / Leads', 'Remarks',
  ];
  const n = (v) => v || 0;
  const lines = reports.map((r) =>
    [
      r.date, r.user?.name, r.outlet?.name,
      n(r.paintersCalled), n(r.contractorsCalled), n(r.builderVisits), n(r.newSites), n(r.siteVisits),
      n(r.customerWalkins), n(r.customerSiteVisits), n(r.quotationsGiven),
      n(r.bhadramProducts), r.bhadramDetails, n(r.pendingEnquiries),
      n(r.ckmSurveys), n(r.ckmQuotations), n(r.ckmOrders),
      n(r.tokensExchanged), n(r.tokenAmount),
      n(r.todaySale), n(r.googleReviews), n(r.complaintsResolved), n(r.pendingComplaints),
      n(r.discountGiven),
      (r.painterCommissions || []).reduce((t, c) => t + (c.amount || 0), 0),
      (r.painterCommissions || []).map((c) => `${c.painter || '-'} / ${c.billNo || '-'} / ${c.amount || 0}`).join('; '),
      (r.registeredContractors || []).map((c) => `${c.name} (${c.type}${c.phone ? `, ${c.phone}` : ''}${c.place ? `, ${c.place}` : ''})`).join('; '),
      n(r.pointUpdates), r.pointDetails,
      (r.referrals || []).map((c) => `${c.name}${c.phone ? ` (${c.phone})` : ''}${c.note ? ` - ${c.note}` : ''}`).join('; '),
      r.remarks,
    ].map(esc).join(',')
  );
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="daily-reports-${range.fromYMD}-to-${range.toYMD}.csv"`);
  res.send('\uFEFF' + [header.join(','), ...lines].join('\n'));
});

module.exports = router;
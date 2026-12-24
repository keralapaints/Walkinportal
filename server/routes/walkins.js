const router = require('express').Router();
const WalkIn = require('../models/WalkIn');
const Source = require('../models/Source');
const { protect, adminOnly, scopedOutlet } = require('../middleware/auth');
const { buildWalkInMatch } = require('../utils/filters');
const { TZ } = require('../utils/dateRange');

router.use(protect, require('../middleware/auth').allowRoles('admin', 'outlet')); // BDMs can't see walk-in data

const POPULATE = [
  { path: 'outlet', select: 'name code city' },
  { path: 'source', select: 'name color category' },
  { path: 'createdBy', select: 'name' },
];

const EDITABLE = [
  'source', 'sourceDetail', 'customerName', 'phone', 'location', 'customerType', 'purpose',
  'visitDate', 'purchased', 'billAmount', 'gmbReviewed', 'gmbReviewName', 'gmbRating', 'notes',
];

const pick = (body) => Object.fromEntries(EDITABLE.filter((k) => body[k] !== undefined).map((k) => [k, body[k]]));
const cleanPhone = (p) => String(p || '').replace(/[^\d+]/g, '');

// Meta for the entry form (purposes list etc.)
router.get('/meta', (_req, res) => {
  res.json({ purposes: WalkIn.PURPOSES, customerTypes: WalkIn.schema.path('customerType').enumValues });
});

// Check if a phone number has visited before (shown as a "Repeat customer" hint on the form)
router.get('/lookup', async (req, res) => {
  const phone = cleanPhone(req.query.phone);
  if (phone.length < 6) return res.json({ found: false });
  const last = await WalkIn.findOne({ phone }).sort({ visitDate: -1 }).populate(POPULATE).lean();
  if (!last) return res.json({ found: false });
  const visits = await WalkIn.countDocuments({ phone });
  res.json({
    found: true,
    visits,
    customerName: last.customerName,
    location: last.location,
    customerType: last.customerType,
    lastVisit: last.visitDate,
    lastOutlet: last.outlet?.name,
    alreadyReviewed: await WalkIn.exists({ phone, gmbReviewed: true }).then(Boolean),
  });
});

// Paginated list with filters
router.get('/', async (req, res) => {
  const { match } = buildWalkInMatch(req);
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(200, Math.max(1, parseInt(req.query.limit, 10) || 25));
  const sort = req.query.sort === 'oldest' ? { visitDate: 1 } : { visitDate: -1 };

  const [items, total] = await Promise.all([
    WalkIn.find(match).sort(sort).skip((page - 1) * limit).limit(limit).populate(POPULATE).lean(),
    WalkIn.countDocuments(match),
  ]);
  res.json({ items, total, page, pages: Math.ceil(total / limit) || 1 });
});

// CSV export of the current filter
router.get('/export', async (req, res) => {
  const { match } = buildWalkInMatch(req);
  const rows = await WalkIn.find(match).sort({ visitDate: -1 }).populate(POPULATE).lean();

  const fmt = (d) =>
    d ? new Intl.DateTimeFormat('en-IN', { timeZone: TZ(), dateStyle: 'medium', timeStyle: 'short' }).format(new Date(d)) : '';
  const esc = (v) => {
    const s = v === undefined || v === null ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const header = [
    'Visit Date', 'Outlet', 'Customer', 'Phone', 'Location', 'Customer Type', 'Source', 'Source Detail', 'Purpose',
    'Purchased', 'Bill Amount', 'GMB Reviewed', 'Review Name', 'Rating', 'Repeat Customer', 'Notes', 'Entered By',
  ];
  const lines = rows.map((r) =>
    [
      fmt(r.visitDate), r.outlet?.name, r.customerName, r.phone, r.location, r.customerType, r.source?.name, r.sourceDetail,
      r.purpose, r.purchased ? 'Yes' : 'No', r.billAmount || 0, r.gmbReviewed ? 'Yes' : 'No', r.gmbReviewName, r.gmbRating,
      r.isRepeat ? 'Yes' : 'No', r.notes, r.createdBy?.name,
    ].map(esc).join(',')
  );

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="walkins-${Date.now()}.csv"`);
  res.send('﻿' + [header.join(','), ...lines].join('\n'));
});

router.get('/:id', async (req, res) => {
  const w = await WalkIn.findById(req.params.id).populate(POPULATE);
  if (!w) return res.status(404).json({ message: 'Not found' });
  const forced = scopedOutlet(req);
  if (forced && String(w.outlet._id) !== String(forced)) return res.status(403).json({ message: 'Not your outlet' });
  res.json(w);
});

router.post('/', async (req, res) => {
  try {
    const data = pick(req.body);
    data.outlet = scopedOutlet(req) || req.body.outlet;
    if (!data.outlet) return res.status(400).json({ message: 'Outlet is required' });
    if (!data.customerName) return res.status(400).json({ message: 'Customer name is required' });
    if (!data.source) return res.status(400).json({ message: 'Please select how the customer came' });

    const src = await Source.findById(data.source);
    if (!src) return res.status(400).json({ message: 'Invalid source' });
    if (src.requiresDetail && !String(data.sourceDetail || '').trim()) {
      return res.status(400).json({ message: `${src.detailLabel || 'Detail'} is required for ${src.name}` });
    }

    data.phone = cleanPhone(data.phone);
    if (data.phone) data.isRepeat = Boolean(await WalkIn.exists({ phone: data.phone }));
    if (data.gmbReviewed) data.gmbReviewedAt = new Date();
    if (!data.purchased) data.billAmount = 0;
    data.createdBy = req.user._id;

    const w = await WalkIn.create(data);
    res.status(201).json(await w.populate(POPULATE));
  } catch (e) {
    res.status(400).json({ message: e.message });
  }
});

router.put('/:id', async (req, res) => {
  try {
    const w = await WalkIn.findById(req.params.id);
    if (!w) return res.status(404).json({ message: 'Not found' });
    const forced = scopedOutlet(req);
    if (forced && String(w.outlet) !== String(forced)) return res.status(403).json({ message: 'Not your outlet' });

    const data = pick(req.body);
    if (data.phone !== undefined) data.phone = cleanPhone(data.phone);
    if (data.gmbReviewed === true && !w.gmbReviewed) data.gmbReviewedAt = new Date();
    if (data.gmbReviewed === false) data.gmbReviewedAt = undefined;
    if (data.purchased === false) data.billAmount = 0;
    if (req.user.role === 'admin' && req.body.outlet) data.outlet = req.body.outlet;

    Object.assign(w, data);
    await w.save();
    res.json(await w.populate(POPULATE));
  } catch (e) {
    res.status(400).json({ message: e.message });
  }
});

// Quick toggle from the list: mark review done / undone
router.patch('/:id/review', async (req, res) => {
  const w = await WalkIn.findById(req.params.id);
  if (!w) return res.status(404).json({ message: 'Not found' });
  const forced = scopedOutlet(req);
  if (forced && String(w.outlet) !== String(forced)) return res.status(403).json({ message: 'Not your outlet' });

  w.gmbReviewed = req.body.gmbReviewed !== undefined ? Boolean(req.body.gmbReviewed) : !w.gmbReviewed;
  w.gmbReviewedAt = w.gmbReviewed ? new Date() : undefined;
  if (req.body.gmbReviewName !== undefined) w.gmbReviewName = req.body.gmbReviewName;
  if (req.body.gmbRating !== undefined) w.gmbRating = req.body.gmbRating || undefined;
  await w.save();
  res.json(await w.populate(POPULATE));
});

router.delete('/:id', adminOnly, async (req, res) => {
  await WalkIn.findByIdAndDelete(req.params.id);
  res.json({ message: 'Walk-in deleted' });
});

module.exports = router;

const router = require('express').Router();
const mongoose = require('mongoose');
const Lead = require('../models/Lead');
const User = require('../models/User');
const { protect, adminOnly, reportAccess } = require('../middleware/auth');

router.use(protect, reportAccess);

const POP = [
  { path: 'assignedTo', select: 'name outlet', populate: { path: 'outlet', select: 'name' } },
  { path: 'assignedBy', select: 'name' },
];

router.get('/meta', (_req, res) => res.json({ statuses: Lead.CALL_STATUSES }));

// Admin: all leads (filter by user / status / search). User: only their own leads.
router.get('/', async (req, res) => {
  const filter = {};
  if (req.user.role === 'admin') {
    if (mongoose.isValidObjectId(req.query.user)) filter.assignedTo = req.query.user;
  } else {
    filter.assignedTo = req.user._id;
  }
  if (req.query.status) filter.callStatus = req.query.status;
  if (req.query.q) {
    const rx = new RegExp(String(req.query.q).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: rx }, { phone: rx }, { place: rx }];
  }
  const leads = await Lead.find(filter).sort({ callStatus: 1, createdAt: -1 }).limit(1000).populate(POP).lean();
  res.json(leads);
});

// Admin: assign many leads at once  { assignedTo, leads: [{ name, phone, place, details }] }
router.post('/', adminOnly, async (req, res) => {
  const { assignedTo, leads } = req.body || {};
  const user = mongoose.isValidObjectId(assignedTo) ? await User.findById(assignedTo) : null;
  if (!user) return res.status(400).json({ message: 'Select the user to assign leads to' });
  const rows = (Array.isArray(leads) ? leads : [])
    .map((l) => ({
      name: String(l.name || '').trim(),
      phone: String(l.phone || '').replace(/[^\d+]/g, ''),
      place: String(l.place || '').trim(),
      details: String(l.details || '').trim(),
    }))
    .filter((l) => l.name);
  if (!rows.length) return res.status(400).json({ message: 'Add at least one lead with a name' });

  const created = await Lead.insertMany(rows.map((r) => ({ ...r, assignedTo: user._id, assignedBy: req.user._id })));
  res.status(201).json({ message: `${created.length} lead(s) assigned to ${user.name}`, count: created.length });
});

// Admin: edit / reassign a lead
router.put('/:id', adminOnly, async (req, res) => {
  const lead = await Lead.findById(req.params.id);
  if (!lead) return res.status(404).json({ message: 'Lead not found' });
  ['name', 'phone', 'place', 'details', 'assignedTo', 'callStatus', 'remarks', 'followUpDate'].forEach((k) => {
    if (req.body[k] !== undefined) lead[k] = req.body[k];
  });
  await lead.save();
  res.json(await lead.populate(POP));
});

// User (own lead) or admin: update call status
router.patch('/:id/status', async (req, res) => {
  const lead = await Lead.findById(req.params.id);
  if (!lead) return res.status(404).json({ message: 'Lead not found' });
  if (req.user.role !== 'admin' && String(lead.assignedTo) !== String(req.user._id)) {
    return res.status(403).json({ message: 'This lead is not assigned to you' });
  }
  const { callStatus, remarks, followUpDate } = req.body || {};
  if (callStatus !== undefined) {
    if (!Lead.CALL_STATUSES.includes(callStatus)) return res.status(400).json({ message: 'Invalid status' });
    lead.callStatus = callStatus;
    lead.calledAt = callStatus === 'Pending' ? undefined : new Date();
  }
  if (remarks !== undefined) lead.remarks = remarks;
  if (followUpDate !== undefined) lead.followUpDate = followUpDate || undefined;
  await lead.save();
  res.json(await lead.populate(POP));
});

router.delete('/:id', adminOnly, async (req, res) => {
  await Lead.findByIdAndDelete(req.params.id);
  res.json({ message: 'Lead deleted' });
});

module.exports = router;
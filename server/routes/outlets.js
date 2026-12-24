const router = require('express').Router();
const Outlet = require('../models/Outlet');
const WalkIn = require('../models/WalkIn');
const User = require('../models/User');
const { protect, adminOnly } = require('../middleware/auth');

router.use(protect, require('../middleware/auth').allowRoles('admin', 'outlet')); // BDMs can't see walk-in data

// List – outlet users only get their own outlet
router.get('/', async (req, res) => {
  const filter = {};
  if (req.user.role === 'outlet') filter._id = req.user.outlet._id;
  if (req.query.active === 'true') filter.active = true;
  const outlets = await Outlet.find(filter).sort({ name: 1 }).lean();

  if (req.user.role === 'admin' && req.query.withCounts === 'true') {
    const [walk, staff] = await Promise.all([
      WalkIn.aggregate([{ $group: { _id: '$outlet', walkins: { $sum: 1 }, reviews: { $sum: { $cond: ['$gmbReviewed', 1, 0] } } } }]),
      User.aggregate([{ $match: { role: 'outlet' } }, { $group: { _id: '$outlet', staff: { $sum: 1 } } }]),
    ]);
    const w = Object.fromEntries(walk.map((x) => [String(x._id), x]));
    const s = Object.fromEntries(staff.map((x) => [String(x._id), x.staff]));
    outlets.forEach((o) => {
      o.totalWalkins = w[o._id]?.walkins || 0;
      o.totalReviews = w[o._id]?.reviews || 0;
      o.staffCount = s[o._id] || 0;
    });
  }
  res.json(outlets);
});

router.post('/', adminOnly, async (req, res) => {
  try {
    const outlet = await Outlet.create(req.body);
    res.status(201).json(outlet);
  } catch (e) {
    res.status(400).json({ message: e.code === 11000 ? 'Outlet name/code already exists' : e.message });
  }
});

router.put('/:id', adminOnly, async (req, res) => {
  try {
    const outlet = await Outlet.findById(req.params.id);
    if (!outlet) return res.status(404).json({ message: 'Outlet not found' });
    const { _id, createdAt, updatedAt, totalWalkins, totalReviews, staffCount, ...body } = req.body;
    Object.assign(outlet, body);
    await outlet.save();
    res.json(outlet);
  } catch (e) {
    res.status(400).json({ message: e.code === 11000 ? 'Outlet name/code already exists' : e.message });
  }
});

router.delete('/:id', adminOnly, async (req, res) => {
  const used = await WalkIn.countDocuments({ outlet: req.params.id });
  if (used) {
    // keep history intact – deactivate instead of delete
    await Outlet.findByIdAndUpdate(req.params.id, { active: false });
    return res.json({ message: `Outlet has ${used} walk-ins, so it was deactivated instead of deleted.` });
  }
  await Outlet.findByIdAndDelete(req.params.id);
  res.json({ message: 'Outlet deleted' });
});

module.exports = router;

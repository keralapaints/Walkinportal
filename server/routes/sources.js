const router = require('express').Router();
const Source = require('../models/Source');
const WalkIn = require('../models/WalkIn');
const { protect, adminOnly } = require('../middleware/auth');

router.use(protect, require('../middleware/auth').allowRoles('admin', 'outlet')); // BDMs can't see walk-in data

router.get('/', async (req, res) => {
  const filter = req.query.active === 'true' ? { active: true } : {};
  res.json(await Source.find(filter).sort({ sortOrder: 1, name: 1 }));
});

router.post('/', adminOnly, async (req, res) => {
  try {
    res.status(201).json(await Source.create(req.body));
  } catch (e) {
    res.status(400).json({ message: e.code === 11000 ? 'Source already exists' : e.message });
  }
});

router.put('/:id', adminOnly, async (req, res) => {
  try {
    const s = await Source.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!s) return res.status(404).json({ message: 'Source not found' });
    res.json(s);
  } catch (e) {
    res.status(400).json({ message: e.code === 11000 ? 'Source already exists' : e.message });
  }
});

router.delete('/:id', adminOnly, async (req, res) => {
  const used = await WalkIn.countDocuments({ source: req.params.id });
  if (used) {
    await Source.findByIdAndUpdate(req.params.id, { active: false });
    return res.json({ message: `Source is used by ${used} walk-ins, so it was hidden instead of deleted.` });
  }
  await Source.findByIdAndDelete(req.params.id);
  res.json({ message: 'Source deleted' });
});

module.exports = router;

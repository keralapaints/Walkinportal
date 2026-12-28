const router = require('express').Router();
const User = require('../models/User');
const { protect, adminOnly } = require('../middleware/auth');

router.use(protect, adminOnly);

router.get('/', async (_req, res) => {
  res.json(await User.find().populate('outlet', 'name code').sort({ role: 1, name: 1 }));
});

router.post('/', async (req, res) => {
  try {
    const { name, email, phone, password, role, outlet, active, reportEnabled } = req.body;
    if (role === 'outlet' && !outlet) return res.status(400).json({ message: 'Select an outlet for outlet users' });
    const user = await User.create({ name, email, phone, password, role, outlet: role === 'outlet' ? outlet : undefined, active, reportEnabled: ['bdm', 'asm'].includes(role) ? false : Boolean(reportEnabled) });
    res.status(201).json(await user.populate('outlet', 'name code'));
  } catch (e) {
    res.status(400).json({ message: e.code === 11000 ? 'Email already registered' : e.message });
  }
});

router.put('/:id', async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select('+password');
    if (!user) return res.status(404).json({ message: 'User not found' });
      const { name, email, phone, password, role, outlet, active, reportEnabled } = req.body;

       if (String(user._id) === String(req.user._id) && ((role && role !== 'admin') || active === false)) {
      return res.status(400).json({ message: 'You cannot demote or disable your own account' });
    }
    if (name !== undefined) user.name = name;
    if (email !== undefined) user.email = email;
    if (phone !== undefined) user.phone = phone;
    if (role !== undefined) user.role = role;
       if (active !== undefined) user.active = active;
    if (reportEnabled !== undefined) user.reportEnabled = Boolean(reportEnabled);
    if (user.role !== 'outlet') user.outlet = undefined; // only outlet staff belong to an outlet
    else if (outlet) user.outlet = outlet;
    if (['bdm', 'asm'].includes(user.role)) user.reportEnabled = false;
    if (user.role === 'outlet' && !user.outlet) return res.status(400).json({ message: 'Select an outlet for outlet users' });
    if (password) user.password = password;

    await user.save();
    res.json(await user.populate('outlet', 'name code'));
  } catch (e) {
    res.status(400).json({ message: e.code === 11000 ? 'Email already registered' : e.message });
  }
});

router.delete('/:id', async (req, res) => {
  if (String(req.params.id) === String(req.user._id)) return res.status(400).json({ message: 'You cannot delete yourself' });
  await User.findByIdAndDelete(req.params.id);
  res.json({ message: 'User deleted' });
});

module.exports = router;

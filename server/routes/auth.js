const router = require('express').Router();
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { protect } = require('../middleware/auth');

const sign = (id) => jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });

router.post('/login', async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ message: 'Email and password are required' });

  const user = await User.findOne({ email: String(email).toLowerCase().trim() })
    .select('+password')
    .populate('outlet', 'name code city gmbReviewLink');

  if (!user || !(await user.matchPassword(password))) {
    return res.status(401).json({ message: 'Invalid email or password' });
  }
  if (!user.active) return res.status(403).json({ message: 'Your account is disabled. Contact admin.' });
  if (user.role === 'outlet' && !user.outlet) {
    return res.status(403).json({ message: 'No outlet assigned to your account. Contact admin.' });
  }

  user.lastLoginAt = new Date();
  await user.save();

  res.json({ token: sign(user._id), user: user.toJSON() });
});

router.get('/me', protect, (req, res) => res.json(req.user));

router.put('/change-password', protect, async (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (!newPassword || newPassword.length < 6) return res.status(400).json({ message: 'New password must be at least 6 characters' });
  const user = await User.findById(req.user._id).select('+password');
  if (!(await user.matchPassword(currentPassword || ''))) return res.status(400).json({ message: 'Current password is wrong' });
  user.password = newPassword;
  await user.save();
  res.json({ message: 'Password updated' });
});

module.exports = router;

const jwt = require('jsonwebtoken');
const User = require('../models/User');

async function protect(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return res.status(401).json({ message: 'Not authorised – please log in' });

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).populate('outlet', 'name code city gmbReviewLink');
    if (!user || !user.active) return res.status(401).json({ message: 'Account disabled or not found' });

    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Session expired – please log in again' });
  }
}

const adminOnly = (req, res, next) => {
  if (req.user?.role !== 'admin') return res.status(403).json({ message: 'Admin access only' });
  next();
};

/** Admin, or a user the admin has enabled for the Daily Activity Report */
const reportAccess = (req, res, next) => {
  if (req.user?.role === 'admin' || req.user?.reportEnabled) return next();
  return res.status(403).json({ message: 'Daily report is not enabled for your account' });
};

/** Only let these roles through, e.g. allowRoles('admin', 'outlet') */
const allowRoles = (...roles) => (req, res, next) => {
  if (roles.includes(req.user?.role)) return next();
  return res.status(403).json({ message: 'You do not have access to this section' });
};

/** Outlet users can only ever touch their own outlet.Returns ObjectId or null (admin = all). */
function scopedOutlet(req) {
  if (req.user.role === 'outlet') return req.user.outlet?._id || req.user.outlet;
  return null;
}

module.exports = { protect, adminOnly, reportAccess, allowRoles, scopedOutlet };

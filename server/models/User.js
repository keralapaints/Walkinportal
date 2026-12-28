const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

/**
 * Roles
 *  - admin  : sees every outlet, all analytics, manages outlets / sources / users
 *  - outlet : outlet staff / manager. Locked to ONE outlet. Logs walk-ins, sees own outlet stats.
 */
const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, trim: true },
    password: { type: String, required: true, minlength: 6, select: false },
    role: { type: String, enum: ['admin', 'outlet', 'bdm', 'asm'], default: 'outlet' }, // bdm = Business Development Manager, asm = Area Sales Manager
    outlet: { type: mongoose.Schema.Types.ObjectId, ref: 'Outlet' },
       active: { type: Boolean, default: true },
    reportEnabled: { type: Boolean, default: false }, // can fill the Daily Activity Report
    lastLoginAt: Date,
  },
  { timestamps: true }
);

userSchema.pre('save', async function hashPassword(next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 10);
  next();
});

userSchema.methods.matchPassword = function matchPassword(plain) {
  return bcrypt.compare(plain, this.password);
};

userSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.password;
    return ret;
  },
});

module.exports = mongoose.model('User', userSchema);

const mongoose = require('mongoose');

const outletSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, unique: true },
    code: { type: String, trim: true, uppercase: true, unique: true, sparse: true },
    city: { type: String, trim: true },
    district: { type: String, trim: true },
    address: { type: String, trim: true },
    phone: { type: String, trim: true },
    // Paste the outlet's Google Business Profile "Ask for reviews" link here.
    // It is shown to staff (with a QR code) so they can ask customers to review.
    gmbReviewLink: { type: String, trim: true },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

// empty code must not collide on the unique index
outletSchema.pre('validate', function cleanCode(next) {
  if (!this.code) this.code = undefined;
  next();
});

module.exports = mongoose.model('Outlet', outletSchema);

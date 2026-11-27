const mongoose = require('mongoose');

/**
 * "How did the customer come?" options – fully editable by admin
 * (CRE, Website, Instagram Ad, Facebook Ad, Google Search, Referral ...)
 * requiresDetail: when true the entry form asks for an extra text (e.g. CRE name, referrer name).
 */
const sourceSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, unique: true },
    category: {
      type: String,
      enum: ['Digital', 'Offline', 'Referral', 'Telecalling', 'Other'],
      default: 'Other',
    },
    color: { type: String, default: '#7c8cff' },
    requiresDetail: { type: Boolean, default: false },
    detailLabel: { type: String, trim: true }, // e.g. "CRE Name"
    sortOrder: { type: Number, default: 0 },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Source', sourceSchema);

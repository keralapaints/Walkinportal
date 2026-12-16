const mongoose = require('mongoose');

const contractorSchema = new mongoose.Schema(
  {
    name: { type: String, trim: true },
    phone: { type: String, trim: true },
    place: { type: String, trim: true },
    type: { type: String, enum: ['Painter', 'Contractor'], default: 'Painter' },
  },
  { _id: false }
);

const referralSchema = new mongoose.Schema(
  {
    name: { type: String, trim: true },
    phone: { type: String, trim: true },
    place: { type: String, trim: true },
    note: { type: String, trim: true },
  },
  { _id: false }
);

/** One report per user per day */
const dailyReportSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    outlet: { type: mongoose.Schema.Types.ObjectId, ref: 'Outlet' },
    date: { type: String, required: true, index: true }, // YYYY-MM-DD (IST)

    bhadramProducts: { type: Number, default: 0, min: 0 }, // Bhadram products introduced
    bhadramDetails: { type: String, trim: true },
    pendingEnquiries: { type: Number, default: 0, min: 0 },

    paintersCalled: { type: Number, default: 0, min: 0 },
    contractorsCalled: { type: Number, default: 0, min: 0 },

    tokensExchanged: { type: Number, default: 0, min: 0 },
    tokenAmount: { type: Number, default: 0, min: 0 },

    registeredContractors: [contractorSchema],

    pointUpdates: { type: Number, default: 0, min: 0 },
    pointDetails: { type: String, trim: true },

    referrals: [referralSchema],

    googleReviews: { type: Number, default: 0, min: 0 },
    remarks: { type: String, trim: true },
  },
  { timestamps: true }
);

dailyReportSchema.index({ user: 1, date: 1 }, { unique: true });

module.exports = mongoose.model('DailyReport', dailyReportSchema);
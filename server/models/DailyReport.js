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

/** Painter commission paid against a bill */
const commissionSchema = new mongoose.Schema(
  {
    painter: { type: String, trim: true },
    billNo: { type: String, trim: true },
    amount: { type: Number, default: 0, min: 0 },
  },
  { _id: false }
);

const count = { type: Number, default: 0, min: 0 };

/** One report per user per day */
const dailyReportSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    outlet: { type: mongoose.Schema.Types.ObjectId, ref: 'Outlet' },
    date: { type: String, required: true, index: true }, // YYYY-MM-DD (IST)

    // Business activities
    paintersCalled: count, // Painter follow-up
    contractorsCalled: count,
    builderVisits: count, // Builder / contractor / architect visits
    newSites: count, // New sites identified
    siteVisits: count, // Site visits completed
    customerWalkins: count,
    customerSiteVisits: count, // Direct customer site visits
    quotationsGiven: count,

    // Bhadram
    bhadramProducts: count, // Bhadram products introduced
    bhadramDetails: { type: String, trim: true },
    pendingEnquiries: count,

    // Colourful Kerala Mission
    ckmSurveys: count,
    ckmQuotations: count,
    ckmOrders: count,

    // Tokens
    tokensExchanged: count,
    tokenAmount: count, // ₹

    // Business performance
    todaySale: count, // ₹
    googleReviews: count,
    complaintsResolved: count,
    pendingComplaints: count,

    // Commercial
    discountGiven: count, // ₹
    painterCommissions: [commissionSchema],

    registeredContractors: [contractorSchema], // New painters / contractors added

    pointUpdates: count,
    pointDetails: { type: String, trim: true },

    referrals: [referralSchema],

    remarks: { type: String, trim: true },
  },
  { timestamps: true }
);

dailyReportSchema.index({ user: 1, date: 1 }, { unique: true });

module.exports = mongoose.model('DailyReport', dailyReportSchema);
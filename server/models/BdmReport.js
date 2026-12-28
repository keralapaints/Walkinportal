const mongoose = require('mongoose');

const num = { type: Number, default: 0, min: 0 };
const text = { type: String, trim: true };

/** Morning Commitment – what the BDM plans to do today */
const morningSchema = new mongoose.Schema(
  {
    totalSitesPlanned: num,
    newSitesPlanned: num,
    buildersArchitectsPlanned: num,
    dealersPaintersPlanned: num,
    quotationFollowups: num,
    pendingLeadsFollowup: num,
    expectedSalesValue: num, // ₹
    targetCommitment: text, // Today's Target & Commitment
    expectedBusiness: text,
    submittedAt: Date,
    updatedAt: Date,
  },
  { _id: false }
);

/** Evening Report – what the BDM actually did */
const eveningSchema = new mongoose.Schema(
  {
    totalSitesVisited: num,
    newSitesGenerated: num,
    buildersArchitectsVisited: num,
    dealersPaintersVisited: num,
    quotationsGiven: num,
    quotationsFollowedUp: num,
    ordersConfirmed: num,
    invoicesGenerated: num,
    totalBusinessGenerated: num, // ₹
    pendingLeads: num,
    tomorrowPlan: text,
    challenges: text, // Challenges / Support Required
    submittedAt: Date,
    updatedAt: Date,
  },
  { _id: false }
);

/** One document per BDM per day, holding both reports */
const bdmReportSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    date: { type: String, required: true, index: true }, // YYYY-MM-DD (IST)
    morning: morningSchema,
    evening: eveningSchema,
  },
  { timestamps: true }
);

bdmReportSchema.index({ user: 1, date: 1 }, { unique: true });

module.exports = mongoose.model('BdmReport', bdmReportSchema);
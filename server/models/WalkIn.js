const mongoose = require('mongoose');

const PURPOSES = ['Purchase', 'Enquiry', 'Estimation', 'Shade / Colour Selection', 'Complaint', 'Other'];

const walkInSchema = new mongoose.Schema(
  {
    outlet: { type: mongoose.Schema.Types.ObjectId, ref: 'Outlet', required: true, index: true },
    source: { type: mongoose.Schema.Types.ObjectId, ref: 'Source', required: true, index: true },
    sourceDetail: { type: String, trim: true }, // CRE name / referrer / campaign etc.

    customerName: { type: String, required: true, trim: true },
    phone: { type: String, trim: true, index: true },
    location: { type: String, trim: true },
    customerType: { type: String, enum: ['Retail', 'Painter', 'Contractor', 'Dealer', 'Other'], default: 'Retail' },
    purpose: { type: String, enum: PURPOSES, default: 'Enquiry' },

    visitDate: { type: Date, default: Date.now, index: true },

    purchased: { type: Boolean, default: false },
    billAmount: { type: Number, default: 0, min: 0 },

    // Google My Business review
    gmbReviewed: { type: Boolean, default: false, index: true },
    gmbReviewedAt: Date,
    gmbReviewName: { type: String, trim: true }, // name shown on Google, helps verification
    gmbRating: { type: Number, min: 1, max: 5 },

    isRepeat: { type: Boolean, default: false }, // same phone visited before (any outlet)
    notes: { type: String, trim: true },

    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

walkInSchema.index({ outlet: 1, visitDate: -1 });
walkInSchema.index({ visitDate: -1, source: 1 });

walkInSchema.statics.PURPOSES = PURPOSES;

module.exports = mongoose.model('WalkIn', walkInSchema);

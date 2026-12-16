const mongoose = require('mongoose');

const CALL_STATUSES = ['Pending', 'Interested', 'Call Back', 'Not Interested', 'Not Reachable', 'Wrong Number', 'Converted'];

/** Leads given by admin to a user (e.g. 10 leads per day). The user updates the call status. */
const leadSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    phone: { type: String, trim: true },
    place: { type: String, trim: true },
    details: { type: String, trim: true },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    assignedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    callStatus: { type: String, enum: CALL_STATUSES, default: 'Pending', index: true },
    remarks: { type: String, trim: true },
    followUpDate: { type: String, trim: true }, // YYYY-MM-DD, used with "Call Back"
    calledAt: Date,
  },
  { timestamps: true }
);

leadSchema.statics.CALL_STATUSES = CALL_STATUSES;

module.exports = mongoose.model('Lead', leadSchema);
const mongoose = require('mongoose');

const LeaveBalanceSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    year: {
        type: Number,
        required: true,
        default: new Date().getFullYear()
    },
    casualLeave: {
        total: { type: Number, default: 12 },
        used: { type: Number, default: 0 }
    },
    sickLeave: {
        total: { type: Number, default: 12 },
        used: { type: Number, default: 0 }
    },
    earnedLeave: {
        total: { type: Number, default: 0 }, // Earned based on work days
        used: { type: Number, default: 0 }
    },
    maternityLeave: {
        total: { type: Number, default: 182 }, // 26 weeks * 7 = 182 days (approx)
        used: { type: Number, default: 0 }
    },
    paternityLeave: {
        total: { type: Number, default: 5 },
        used: { type: Number, default: 0 }
    },
    unpaidLeave: { // No limit, just track usage
        used: { type: Number, default: 0 }
    },
    updatedAt: {
        type: Date,
        default: Date.now
    }
});

// Compound index to ensure one balance record per user per year
LeaveBalanceSchema.index({ user: 1, year: 1 }, { unique: true });

module.exports = mongoose.model('LeaveBalance', LeaveBalanceSchema);

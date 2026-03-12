const mongoose = require('mongoose');
const User = require('./models/User');
const Leave = require('./models/Leave');
require('dotenv').config();

const runTest = async () => {
    try {
        await mongoose.connect('mongodb://localhost:27017/hrms');

        // Mock User
        const userId = new mongoose.Types.ObjectId();

        // 1. Create Paid Leave (Casual) on Jan 8th
        const casualLeave = new Leave({
            user: userId,
            leaveType: 'Casual',
            startDate: new Date('2026-01-08'),
            endDate: new Date('2026-01-08'),
            status: 'Approved',
            reason: 'Test Jan 8 Deduction'
        });
        await casualLeave.save();

        // 3. Run the Logic (Simulated from payroll.js)
        console.log('--- Simulating Payroll Logic for Jan 8th ---');

        const paidDaysSet = new Set();

        // Fetch leaves
        const leaves = [casualLeave];

        console.log(`Found ${leaves.length} approved leaves.`);

        leaves.forEach(leave => {
            const s = new Date(leave.startDate);
            const e = new Date(leave.endDate);

            for (let d = new Date(s); d <= e; d.setDate(d.getDate() + 1)) {
                if (leave.leaveType !== 'Unpaid') {
                    const dateStr = d.toISOString().split('T')[0];
                    paidDaysSet.add(dateStr);
                    console.log(`Date ${dateStr} is PAID (${leave.leaveType})`);
                } else {
                    console.log(`Date ${d.toISOString().split('T')[0]} is UNPAID (${leave.leaveType})`);
                }
            }
        });

        console.log(`Total Paid Leave Days: ${paidDaysSet.size}`);

        if (paidDaysSet.size === 1) {
            console.log('✅ Success: Jan 8th is counted as PAID.');
        } else {
            console.log(`❌ Failure: Jan 8th was NOT counted as paid.`);
        }

        await Leave.deleteMany({ user: userId });
        await mongoose.disconnect();
    } catch (err) {
        console.error(err);
    }
};

runTest();

const mongoose = require('mongoose');
const User = require('./models/User');
const Leave = require('./models/Leave');
const Payroll = require('./models/Payroll');
const Attendance = require('./models/Attendance');
require('dotenv').config();

const inspectJanData = async () => {
    try {
        await mongoose.connect('mongodb://localhost:27017/hrms');
        console.log('Connected to MongoDB');

        // Find the user (assuming the main user or we check all)
        // Let's look for a user who has some attendance/leave on Jan 8.
        const users = await User.find();
        console.log(`Found ${users.length} users.`);

        console.log('\n--- All Leaves in Jan 2026 ---');
        const startJan = new Date('2026-01-01');
        const endJan = new Date('2026-01-31');
        const allLeaves = await Leave.find({
            startDate: { $gte: startJan, $lte: endJan }
        }).populate('user', 'name');

        allLeaves.forEach(l => {
            console.log(`- ${l.user.name}: ${l.leaveType} (${l.startDate.toDateString()} - ${l.endDate.toDateString()}) Status: ${l.status}`);
        });

        for (let user of users) {
            console.log(`\nChecking User: ${user.name} (${user._id}) Role: ${user.role}`);

            // 1. Check Attendance for Jan 8
            const start = new Date('2026-01-08T00:00:00');
            const end = new Date('2026-01-08T23:59:59');

            const att = await Attendance.findOne({
                user: user._id,
                date: { $gte: start, $lte: end }
            });

            if (att) {
                console.log(`- Attendance Jan 8: ${att.status}`);
            } else {
                console.log(`- Attendance Jan 8: ABSENT (No Record)`);
            }

            // 2. Check Leave covering Jan 8
            const leave = await Leave.findOne({
                user: user._id,
                $or: [
                    { startDate: { $lte: end }, endDate: { $gte: start } }
                ]
            });
            console.log(`- Leave covering Jan 8: ${leave ? `${leave.leaveType} (${leave.status})` : 'None'}`);

            // 3. Check Payroll for January (Month 0 in JS Date, but stored as 1-2026 string probably)
            // The payroll model usually stores the current status.
            const payroll = await Payroll.findOne({ user: user._id });
            if (payroll) {
                console.log(`- Payroll Status: ${payroll.status}`);
                console.log(`- Pay Month: ${payroll.payMonth}`);
                console.log(`- Deductions: ${payroll.deductions}`);
                console.log(`- Net Salary: ${payroll.netSalary}`);
            } else {
                console.log('- No Payroll Record');
            }
        }

        await mongoose.disconnect();
    } catch (err) {
        console.error(err);
    }
};

inspectJanData();

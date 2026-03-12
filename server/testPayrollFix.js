const mongoose = require('mongoose');
const User = require('./models/User');
const Leave = require('./models/Leave');
const Attendance = require('./models/Attendance');
const Payroll = require('./models/Payroll');
const Holiday = require('./models/Holiday');
const dotenv = require('dotenv');

dotenv.config();

const connectDB = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI, {
            useNewUrlParser: true,
            useUnifiedTopology: true,
        });
        console.log('MongoDB Connected');
    } catch (err) {
        console.error(err.message);
        process.exit(1);
    }
};

const runSimulation = async () => {
    await connectDB();
    const user = await User.findOne({ name: { $regex: 'Neel', $options: 'i' } });
    if (!user) {
        console.log('Neel not found');
        process.exit();
    }
    console.log(`Analyzing for: ${user.name}`);

    const userId = user._id;
    // Jan 2026
    const year = 2026;
    const month = 0; // Jan
    const startOfMonth = new Date(year, month, 1);
    const endOfMonth = new Date(year, month + 1, 0);

    // 1. Total Days
    const totalDaysInMonth = endOfMonth.getDate();
    console.log(`Total Days: ${totalDaysInMonth}`);

    // 2. Weekends
    let weekends = 0;
    for (let d = new Date(startOfMonth); d <= endOfMonth; d.setDate(d.getDate() + 1)) {
        const day = d.getDay();
        if (day === 0 || day === 6) weekends++;
    }
    console.log(`Weekends: ${weekends}`);

    // 3. Holidays
    const holidays = await Holiday.find({
        date: { $gte: startOfMonth, $lte: endOfMonth }
    });
    let effectiveHolidays = 0;
    holidays.forEach(h => {
        const day = new Date(h.date).getDay();
        if (day !== 0 && day !== 6) effectiveHolidays++;
    });
    console.log(`Effective Holidays: ${effectiveHolidays}`);

    // 4. Working Days
    const workingDays = totalDaysInMonth - weekends - effectiveHolidays;
    console.log(`Target Working Days: ${workingDays}`);

    // 5. Paid Days Set
    const paidDaysSet = new Set();
    const attendanceRecords = await Attendance.find({
        user: userId,
        date: { $gte: startOfMonth, $lte: endOfMonth },
        status: { $in: ['Present', 'Half-day'] }
    });
    attendanceRecords.forEach(att => {
        const d = new Date(att.date);
        paidDaysSet.add(d.toISOString().split('T')[0]);
    });
    console.log(`Distinct Presence Days: ${paidDaysSet.size} (from ${attendanceRecords.length} records)`);
    console.log('--- Present Dates ---');
    Array.from(paidDaysSet).sort().forEach(d => console.log(d));

    // 6. Leaves
    const leaveRecords = await Leave.find({
        user: userId,
        status: 'Approved',
        startDate: { $lte: endOfMonth },
        endDate: { $gte: startOfMonth }
    });

    leaveRecords.forEach(leave => {
        const s = new Date(leave.startDate);
        const e = new Date(leave.endDate);
        const overlapStart = s > startOfMonth ? s : startOfMonth;
        const overlapEnd = e < endOfMonth ? e : endOfMonth;

        for (let d = new Date(overlapStart); d <= overlapEnd; d.setDate(d.getDate() + 1)) {
            const day = d.getDay();
            if (day === 0 || day === 6) continue;

            const isHoliday = holidays.some(h => {
                const hDate = new Date(h.date);
                return hDate.getDate() === d.getDate() && hDate.getMonth() === d.getMonth();
            });
            if (isHoliday) continue;

            if (leave.leaveType === 'Sick' || leave.leaveType === 'Office') {
                const dateStr = d.toISOString().split('T')[0];
                if (!paidDaysSet.has(dateStr)) {
                    console.log(`Adding Paid Leave Day: ${dateStr}`);
                    paidDaysSet.add(dateStr);
                } else {
                    console.log(`Overlap/Redundant Leave Day: ${dateStr}`);
                }
            }
        }
    });

    const totalPaidDays = paidDaysSet.size;
    console.log(`Total Paid Days: ${totalPaidDays}`);

    // 7. Chargeable
    let chargeableDays = workingDays - totalPaidDays;
    if (chargeableDays < 0) chargeableDays = 0;
    console.log(`Chargeable Days (Deduction): ${chargeableDays}`);

    process.exit();
};

runSimulation();

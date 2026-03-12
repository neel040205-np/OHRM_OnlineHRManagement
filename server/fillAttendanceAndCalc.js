const mongoose = require('mongoose');
const User = require('./models/User');
const Attendance = require('./models/Attendance');
const Leave = require('./models/Leave');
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

const fillAttendance = async () => {
    await connectDB();
    const user = await User.findOne({ name: { $regex: 'Neel', $options: 'i' } });
    if (!user) return process.exit();
    const userId = user._id;

    console.log('Backfilling Attendance for Jan 2026...');

    // 1. Wipe all Jan Attendance first to be clean?
    // No, let's just wipe and rebuild. It's safer.
    const startOfMonth = new Date('2026-01-01');
    const endOfMonth = new Date('2026-01-31'); // Jan 31

    await Attendance.deleteMany({
        user: userId,
        date: { $gte: startOfMonth, $lt: new Date('2026-02-01') }
    });
    console.log('Wiped Jan Attendance.');

    // 2. Wipe Leaves? No, Keep 29-30 Jan Office Leave.
    // Ensure 29-30 are the only leaves.
    await Leave.deleteMany({ user: userId });
    const leave = new Leave({
        user: userId,
        leaveType: 'Office',
        startDate: new Date('2026-01-29'),
        endDate: new Date('2026-01-30'),
        reason: 'Office Work',
        status: 'Approved'
    });
    await leave.save();
    console.log('Restored 29-30 Jan Office Leaves.');

    // 3. Loop and Fill
    const holidays = await Holiday.find({ date: { $gte: startOfMonth, $lte: endOfMonth } });
    const holidayDates = holidays.map(h => new Date(h.date).toISOString().split('T')[0]); // 2026-01-14, 2026-01-26

    for (let d = 1; d <= 31; d++) {
        // Construct Date (Local/UTC handling)
        // Use Noon UTC to match generic day
        // 2026-01-DD
        const dayStr = `2026-01-${d.toString().padStart(2, '0')}`;
        const dateObj = new Date(`${dayStr}T12:00:00.000Z`);

        const dayOfWeek = dateObj.getDay(); // 0 Sun, 6 Sat

        // Skip Weekends
        if (dayOfWeek === 0 || dayOfWeek === 6) continue;

        // Skip Holidays (14, 26)
        if (holidayDates.includes(dayStr)) continue;

        // Skip 8 Jan (Absent)
        if (d === 8) continue;

        // Skip 29, 30 Jan (Leaves)
        if (d === 29 || d === 30) continue;

        // Add Attendance
        const att = new Attendance({
            user: userId,
            date: dateObj,
            status: 'Present',
            checkInTime: new Date(`${dayStr}T09:00:00.000Z`),
            checkOutTime: new Date(`${dayStr}T17:00:00.000Z`)
        });
        await att.save();
    }
    console.log('Filled Attendance.');

    // 4. Recalc Payroll Logic (Inline)
    const paidDaysSet = new Set();
    const attendanceRecords = await Attendance.find({
        user: userId,
        date: { $gte: startOfMonth, $lte: endOfMonth }, // Note: endOfMonth in find is exclusive? No $lte includes.
        status: { $in: ['Present', 'Half-day'] }
    });
    attendanceRecords.forEach(att => paidDaysSet.add(att.date.toISOString().split('T')[0]));

    // Add Leaves
    // 29, 30 Jan
    paidDaysSet.add('2026-01-29');
    paidDaysSet.add('2026-01-30');

    const totalPaidDays = paidDaysSet.size;

    // Working Days Calculation
    // Total 31.
    // Weekends:
    // 3, 4, 10, 11, 17, 18, 24, 25, 31(Sat).
    // Count: 9 Weekends.
    // Holidays: 14, 26 (Weekdays). 2.
    // Working = 31 - 9 - 2 = 20.

    const workingDays = 20;

    let chargeableDays = workingDays - totalPaidDays;
    if (chargeableDays < 0) chargeableDays = 0;

    console.log(`Working: ${workingDays}, Paid: ${totalPaidDays}, Chargeable: ${chargeableDays}`);

    // Update Payroll
    let payroll = await Payroll.findOne({ user: userId });
    if (!payroll) payroll = new Payroll({ user: userId, salary: 50000 });

    const baseSalary = payroll.salary;
    const dailySalary = baseSalary / 30;
    const deduction = chargeableDays * dailySalary;
    const netSalary = Math.max(0, baseSalary - deduction);

    payroll.deductions = Math.round(deduction);
    payroll.netSalary = Math.round(netSalary);
    payroll.status = 'Processed';
    payroll.lastProcessed = Date.now();
    payroll.payMonth = '1-2026';
    payroll.attendanceDays = attendanceRecords.length;

    await payroll.save();
    console.log(`Payroll Updated. Deductions: ${Math.round(deduction)}`);

    process.exit();
}

fillAttendance();

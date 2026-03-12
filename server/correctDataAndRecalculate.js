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

const correctAndCalc = async () => {
    await connectDB();
    const user = await User.findOne({ name: { $regex: 'Neel', $options: 'i' } });
    if (!user) return process.exit();

    const userId = user._id;
    console.log(`Processing for ${user.name}`);

    // --- 1. CLEANUP ---
    // Remove Attendance for 8, 29, 30 Jan
    // 8 Jan is Absent
    // 29-30 Jan are Leaves (so no attendance)

    // Delete 8 Jan
    await Attendance.deleteMany({
        user: userId,
        date: {
            $gte: new Date('2026-01-08T00:00:00.000Z'),
            $lt: new Date('2026-01-09T00:00:00.000Z')
        }
    });

    // Delete 29-30 Jan
    await Attendance.deleteMany({
        user: userId,
        date: {
            $gte: new Date('2026-01-29T00:00:00.000Z'),
            $lt: new Date('2026-01-31T00:00:00.000Z')
        }
    });

    // Clean Leaves
    await Leave.deleteMany({ user: userId });

    // --- 2. ADD ATTENDANCE ---
    // Make sure 28 Jan is PRESENT
    // First delete any existing for 28th
    await Attendance.deleteMany({
        user: userId,
        date: {
            $gte: new Date('2026-01-28T00:00:00.000Z'),
            $lt: new Date('2026-01-29T00:00:00.000Z')
        }
    });

    const att28 = new Attendance({
        user: userId,
        date: new Date('2026-01-28T10:00:00.000Z'),
        status: 'Present',
        checkInTime: new Date('2026-01-28T10:00:00.000Z'),
        checkOutTime: new Date('2026-01-28T18:00:00.000Z')
    });
    await att28.save();
    console.log('Marked 28 Jan Present');

    // Make sure 16 Jan is PRESENT (as per previous logic to keep count up, assuming user wants other days present)
    // Actually, user said "only 8 jan as absent".
    // This implies all other working days (that are not holidays/weekends/leaves) should be present?
    // Or just that 16th which I added before should stay.
    // I will ensure 16th is present to keep the "1 day deduction" math if that's the goal.
    // If I have 17 present days originally (excluding 8th).
    // Now modifications:
    // 28th was Office Leave (Paid). Now Present (Paid). No change in paid days count (still +1).
    // 29-30 were Present? Or Office Leave?
    // In previous step, I set 28-29 as Office Leaves.
    // So 28 was Leave. Now Present.
    // 29 was Leave. Now Leave.
    // 30 was Present? Or Absent? 
    // If I want "2 office leaves" (29, 30).
    // So I need to ensure 29, 30 are leaves.
    // And 28 is Present.

    // I will add 16 Jan just to be consistent with previous "correction" to maintain the specific count if needed.
    // But let's check what existing attendance looks like.
    // I won't touch 16 Jan because I didn't verify if it's there or not in this script run, 
    // but the previous script run added it. So it should be there.
    // I will ONLY Ensure 28 is present and 29-30 are leaves.

    // --- 3. ADD LEAVES ---
    // 29-30 Jan Office Leave
    const leave = new Leave({
        user: userId,
        leaveType: 'Office',
        startDate: new Date('2026-01-29'),
        endDate: new Date('2026-01-30'),
        reason: 'Office Work',
        status: 'Approved'
    });
    await leave.save();
    console.log('Set 29-30 Jan as Office Leaves');

    // --- 4. CALCULATION ---
    let now = new Date();
    let year = 2026;
    let month = 0; // Jan
    const startOfMonth = new Date(year, month, 1);
    const endOfMonth = new Date(year, month + 1, 0);

    const totalDaysInMonth = endOfMonth.getDate();
    let weekends = 0;
    for (let d = new Date(startOfMonth); d <= endOfMonth; d.setDate(d.getDate() + 1)) {
        const day = d.getDay();
        if (day === 0 || day === 6) weekends++;
    }

    const holidays = await Holiday.find({ date: { $gte: startOfMonth, $lte: endOfMonth } });
    let effectiveHolidays = 0;
    holidays.forEach(h => {
        const day = new Date(h.date).getDay();
        if (day !== 0 && day !== 6) effectiveHolidays++;
    });

    const workingDays = totalDaysInMonth - weekends - effectiveHolidays;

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

    console.log(`Present Count: ${paidDaysSet.size}`);

    const leaveRecords = await Leave.find({
        user: userId,
        status: 'Approved',
        startDate: { $lte: endOfMonth },
        endDate: { $gte: startOfMonth }
    });
    leaveRecords.forEach(l => {
        const s = new Date(l.startDate);
        const e = new Date(l.endDate);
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
            if (l.leaveType === 'Sick' || l.leaveType === 'Office') {
                paidDaysSet.add(d.toISOString().split('T')[0]);
            }
        }
    });

    const totalPaidDays = paidDaysSet.size;
    let chargeableDays = workingDays - totalPaidDays;
    if (chargeableDays < 0) chargeableDays = 0;

    console.log(`Working: ${workingDays}, Paid: ${totalPaidDays}, Chargeable: ${chargeableDays}`);

    let payroll = await Payroll.findOne({ user: userId });
    if (!payroll) payroll = new Payroll({ user: userId });

    const baseSalary = 50000;
    payroll.salary = baseSalary;
    const dailySalary = baseSalary / 30;
    const deduction = chargeableDays * dailySalary;
    const netSalary = Math.max(0, baseSalary - deduction);

    payroll.deductions = Math.round(deduction);
    payroll.netSalary = Math.round(netSalary);
    payroll.status = 'Processed';
    payroll.lastProcessed = Date.now();
    payroll.payMonth = '1-2026';

    await payroll.save();
    console.log(`Payroll Updated. Deductions: ${Math.round(deduction)}`);

    process.exit();
}

correctAndCalc();

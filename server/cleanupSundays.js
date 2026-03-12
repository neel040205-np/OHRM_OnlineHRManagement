const mongoose = require('mongoose');
const User = require('./models/User');
const Attendance = require('./models/Attendance');
const Payroll = require('./models/Payroll');
const Leave = require('./models/Leave');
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

const cleanAndCalc = async () => {
    await connectDB();
    const user = await User.findOne({ name: { $regex: 'Neel', $options: 'i' } });
    if (!user) return process.exit();
    const userId = user._id;

    console.log('Cleaning Sundays for correct deduction logic...');

    // Remove Attendance on Sundays (4 Jan, 11 Jan, 18 Jan, 25 Jan)
    // 4 Jan
    await Attendance.deleteMany({
        user: userId,
        date: {
            $gte: new Date('2026-01-04T00:00:00.000Z'),
            $lt: new Date('2026-01-05T00:00:00.000Z')
        }
    });

    // 11 Jan
    await Attendance.deleteMany({
        user: userId,
        date: {
            $gte: new Date('2026-01-11T00:00:00.000Z'),
            $lt: new Date('2026-01-12T00:00:00.000Z')
        }
    });

    // 18 Jan
    await Attendance.deleteMany({
        user: userId,
        date: {
            $gte: new Date('2026-01-18T00:00:00.000Z'),
            $lt: new Date('2026-01-19T00:00:00.000Z')
        }
    });

    // 25 Jan
    await Attendance.deleteMany({
        user: userId,
        date: {
            $gte: new Date('2026-01-25T00:00:00.000Z'),
            $lt: new Date('2026-01-26T00:00:00.000Z')
        }
    });

    console.log('Removed Sunday Attendances.');

    // Recalculate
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

    const workingDays = totalDaysInMonth - weekends - effectiveHolidays; // Should be 20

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
    console.log('--- Present Dates After Cleanup ---');
    Array.from(paidDaysSet).sort().forEach(d => console.log(d));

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

    // Check if payroll exists, if not create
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

    await payroll.save();
    console.log(`Payroll Updated. Deductions: ${Math.round(deduction)}`);

    process.exit();
}

cleanAndCalc();

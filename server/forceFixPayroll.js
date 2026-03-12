const mongoose = require('mongoose');
const User = require('./models/User');
const Attendance = require('./models/Attendance');
const Payroll = require('./models/Payroll');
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

const forceFix = async () => {
    await connectDB();
    const user = await User.findOne({ name: { $regex: 'Neel', $options: 'i' } });
    if (!user) return process.exit();
    const userId = user._id;

    console.log(`Fixing Payroll for ${user.name}...`);

    // Verify Attendance Count
    const start = new Date('2026-01-01T00:00:00.000Z');
    const end = new Date('2026-02-01T00:00:00.000Z');
    const records = await Attendance.find({
        user: userId,
        date: { $gte: start, $lt: end }
    });
    console.log(`Actual Attendance Count in DB: ${records.length}`);

    // If 17, we proceed.
    // 17 Present + 2 Leaves (Office) = 19 Paid days.
    // Working Days = 20.
    // Chargeable = 1.

    // Hard calc properties
    const paidDays = records.length + 2; // +2 for 29,30 Jan Office Leaves
    const workingDays = 20;
    const chargeable = Math.max(0, workingDays - paidDays);

    console.log(`Paid: ${paidDays} vs Working: ${workingDays} -> Chargeable: ${chargeable}`);

    // Update Payroll
    let payroll = await Payroll.findOne({ user: userId });
    if (!payroll) payroll = new Payroll({ user: userId, salary: 50000 });

    const baseSalary = 50000;
    const dailySalary = baseSalary / 30;
    const deduction = Math.round(chargeable * dailySalary);
    const netSalary = Math.round(baseSalary - deduction);

    payroll.salary = baseSalary;
    payroll.deductions = deduction;
    payroll.netSalary = netSalary;
    payroll.attendanceDays = records.length; // Should be 17
    payroll.status = 'Processed';
    payroll.lastProcessed = Date.now();
    payroll.payMonth = '1-2026';

    await payroll.save();
    console.log(`Forced Update on Payroll ID: ${payroll._id}`);
    console.log(`Forced Update: Days=${payroll.attendanceDays}, Ded=${payroll.deductions}, Net=${payroll.netSalary}`);

    process.exit();
}

forceFix();

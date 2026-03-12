const mongoose = require('mongoose');
const Attendance = require('./models/Attendance');
const User = require('./models/User');
const Playlist = require('./models/Payroll'); // Typo in import name in mind? No, Payroll.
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

const removeDuplicate = async () => {
    await connectDB();
    const user = await User.findOne({ name: { $regex: 'Neel', $options: 'i' } });
    if (!user) return process.exit();
    const userId = user._id;

    console.log(`Removing duplicate for ${user.name}...`);

    // Target the specific timestamp: 2025-12-31T18:30:00.000Z
    // Using a small range to be safe
    const targetDate = new Date('2025-12-31T18:30:00.000Z');

    const res = await Attendance.deleteOne({
        user: userId,
        date: targetDate
    });

    console.log(`Deleted Count: ${res.deletedCount}`);

    // Verify Remaining Count
    const start = new Date('2025-12-25T00:00:00.000Z');
    const end = new Date('2026-02-05T00:00:00.000Z');
    const count = await Attendance.countDocuments({
        user: userId,
        date: { $gte: start, $lt: end }
    });
    console.log(`Remaining Records: ${count}`); // Should be 17

    if (count === 17) {
        // Recalc Payroll
        let payroll = await Payroll.findOne({ user: userId });
        if (payroll) {
            const baseSalary = 50000;
            const paidDays = count + 2; // 17 + 2 Office Leave = 19
            const workingDays = 20;
            const chargeable = Math.max(0, workingDays - paidDays); // 1
            const dailySalary = baseSalary / 30;
            const deduction = Math.round(chargeable * dailySalary);
            const netSalary = Math.round(baseSalary - deduction);

            payroll.attendanceDays = count;
            payroll.deductions = deduction;
            payroll.netSalary = netSalary;
            payroll.status = 'Processed';
            payroll.lastProcessed = Date.now();
            await payroll.save();
            console.log(`Payroll Adjusted: Days=${count}, Ded=${deduction}, Net=${netSalary}`);
        }
    }

    process.exit();
};

removeDuplicate();

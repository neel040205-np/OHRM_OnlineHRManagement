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

const listAttendance = async () => {
    await connectDB();
    const user = await User.findOne({ name: { $regex: 'Neel', $options: 'i' } });
    if (!user) return process.exit();
    const userId = user._id;

    console.log(`Attendance for ${user.name} in Jan 2026:`);

    const start = new Date('2025-12-25T00:00:00.000Z');
    const end = new Date('2026-02-05T00:00:00.000Z');

    const records = await Attendance.find({
        user: userId,
        date: { $gte: start, $lt: end }
    }).sort({ date: 1 });

    console.log(`Total Count (Dec 25 - Feb 5): ${records.length}`);
    records.forEach(r => {
        console.log(`${r.date.toISOString()} - ${r.status}`);
    });

    const payroll = await Payroll.findOne({ user: userId });
    console.log(`\nPayroll Record (ID: ${payroll._id}):`);
    console.log(`PayMonth: ${payroll.payMonth}`);
    console.log(`Ded: ${payroll.deductions}, Net: ${payroll.netSalary}, Days: ${payroll.attendanceDays}`);

    process.exit();
};

listAttendance();

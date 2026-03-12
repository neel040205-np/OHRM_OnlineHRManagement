const mongoose = require('mongoose');
const Payroll = require('./models/Payroll');
const User = require('./models/User');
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

const checkState = async () => {
    await connectDB();
    const user = await User.findOne({ name: { $regex: 'Neel', $options: 'i' } });
    if (!user) {
        console.log('User not found');
        process.exit();
    }

    const payroll = await Payroll.findOne({ user: user._id });
    console.log(`User: ${user.name}`);
    console.log(`Payroll Status (ID: ${payroll._id}):`);
    console.log(`- Attendance Days: ${payroll.attendanceDays}`);
    console.log(`- Deductions: ${payroll.deductions}`);
    console.log(`- Net Salary: ${payroll.netSalary}`);
    console.log(`- Last Processed: ${payroll.lastProcessed}`);

    process.exit();
};

checkState();

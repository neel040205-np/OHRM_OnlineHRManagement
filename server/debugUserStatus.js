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

const debugUser = async () => {
    try {
        await connectDB();

        const users = await User.find({});
        console.log('All Users:');
        users.forEach(u => console.log(`- ${u.name} (${u.email}) [${u.role}] ID: ${u._id}`));

        const user = users.find(u => u.name.toLowerCase().includes('neel'));

        if (!user) {
            console.log('User Neel not found among the list.');
            process.exit();
        }

        console.log(`Found User: ${user.name} (${user.email})`);
        await analyzeUser(user);
        process.exit();

    } catch (err) {
        console.error(err);
        process.exit(1);
    }
};

const analyzeUser = async (user) => {
    // 1. Check Leaves
    const leaves = await Leave.find({ user: user._id });
    console.log('\n--- LEAVES ---');
    leaves.forEach(l => {
        console.log(`Type: ${l.leaveType}, Status: ${l.status}, Date: ${l.startDate.toISOString().split('T')[0]} to ${l.endDate.toISOString().split('T')[0]}`);
    });

    // 2. Check Attendance Count for current month
    const now = new Date();
    // Assuming context is Jan 2026 based on user prompt "in month jaunary"
    const startOfMonth = new Date('2026-01-01');
    const endOfMonth = new Date('2026-01-31');

    const attendance = await Attendance.find({
        user: user._id,
        date: { $gte: startOfMonth, $lte: endOfMonth }
    });
    console.log(`\n--- ATTENDANCE (Jan 2026) ---`);
    console.log(`Total Records: ${attendance.length}`);
    const present = attendance.filter(a => a.status === 'Present').length;
    console.log(`Present: ${present}`);

    // Approval Logic
    let updated = false;
    for (const leave of leaves) {
        if (leave.status === 'Pending') {
            leave.status = 'Approved';
            leave.adminRemark = 'Auto-approved for verification';
            await leave.save();
            console.log(`Approved leave: ${leave._id}`);
            updated = true;
        }
    }

    if (updated) {
        console.log('Approved pending leaves.');
    } else {
        console.log('No pending leaves found.');
    }
};

debugUser();

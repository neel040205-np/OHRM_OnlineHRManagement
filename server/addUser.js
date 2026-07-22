const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const dotenv = require('dotenv');

dotenv.config();

const User = require('./models/User');
const LeaveBalance = require('./models/LeaveBalance');
const Payroll = require('./models/Payroll');

const addUser = async () => {
    try {
        const uri = process.env.MONGO_URI || 'mongodb://localhost:27017/ohrm';
        await mongoose.connect(uri, {
            useNewUrlParser: true,
            useUnifiedTopology: true
        });
        console.log('Connected to MongoDB.');

        // Delete if already exists to prevent duplicate key errors
        const existingUser = await User.findOne({ email: 'nisarg2005@gmail.com' });
        if (existingUser) {
            await LeaveBalance.deleteMany({ user: existingUser._id });
            await Payroll.deleteMany({ user: existingUser._id });
            await User.findByIdAndDelete(existingUser._id);
            console.log('Cleared existing records for nisarg2005@gmail.com.');
        }

        const salt = await bcrypt.genSalt(10);
        const passwordHash = await bcrypt.hash('nisarg123', salt);

        const newUser = new User({
            name: 'Nisarg Parmar',
            email: 'nisarg2005@gmail.com',
            password: passwordHash,
            role: 'Employee'
        });

        await newUser.save();
        console.log('Employee user created successfully.');

        // Seed Leave Balance
        const currentYear = new Date().getFullYear();
        const leaveBalance = new LeaveBalance({
            user: newUser._id,
            year: currentYear,
            casualLeave: { total: 12, used: 0 },
            sickLeave: { total: 12, used: 0 },
            earnedLeave: { total: 10, used: 0 },
            maternityLeave: { total: 182, used: 0 },
            paternityLeave: { total: 5, used: 0 },
            unpaidLeave: { used: 0 }
        });
        await leaveBalance.save();
        console.log('Leave balance seeded.');

        // Seed pending payroll
        const now = new Date();
        const monthString = `${String(now.getMonth() + 1).padStart(2, '0')}-${now.getFullYear()}`;
        const payroll = new Payroll({
            user: newUser._id,
            salary: 50000,
            status: 'Pending',
            payMonth: monthString,
            deductions: 0,
            netSalary: 0,
            attendanceDays: 0
        });
        await payroll.save();
        console.log('Payroll profile seeded.');

        console.log('User additions completed successfully.');
        process.exit(0);
    } catch (err) {
        console.error('Error adding user:', err);
        process.exit(1);
    }
};

addUser();

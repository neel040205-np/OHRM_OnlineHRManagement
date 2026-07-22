const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const dotenv = require('dotenv');

dotenv.config();

const User = require('./models/User');
const Attendance = require('./models/Attendance');
const Holiday = require('./models/Holiday');
const Leave = require('./models/Leave');
const LeaveBalance = require('./models/LeaveBalance');
const Notice = require('./models/Notice');
const Payroll = require('./models/Payroll');

const seedData = async () => {
    try {
        if (!process.env.MONGO_URI) {
            console.error('MONGO_URI is not defined in the environment variables!');
            process.exit(1);
        }

        await mongoose.connect(process.env.MONGO_URI, {
            useNewUrlParser: true,
            useUnifiedTopology: true
        });
        console.log('MongoDB Connected successfully.');

        // 1. Clear existing data
        console.log('Clearing database collection records...');
        await User.deleteMany({});
        await Attendance.deleteMany({});
        await Holiday.deleteMany({});
        await Leave.deleteMany({});
        await LeaveBalance.deleteMany({});
        await Notice.deleteMany({});
        await Payroll.deleteMany({});

        // 2. Seed Users
        console.log('Seeding Users...');
        const salt = await bcrypt.genSalt(10);
        
        // HR User
        const hrPassword = await bcrypt.hash('Admin@123', salt);
        const hrUser = new User({
            name: 'HR Admin',
            email: 'hr@example.com',
            password: hrPassword,
            role: 'HR'
        });
        await hrUser.save();
        console.log(`Created HR user: ${hrUser.email} (pass: Admin@123)`);

        // Employee User
        const empPassword = await bcrypt.hash('Neel@123', salt);
        const employeeUser = new User({
            name: 'Neel Patel',
            email: 'neelpatelnp.0402@gmail.com',
            password: empPassword,
            role: 'Employee'
        });
        await employeeUser.save();
        console.log(`Created Employee user: ${employeeUser.email} (pass: Neel@123)`);

        // Employee User 2
        const nisargPassword = await bcrypt.hash('nisarg123', salt);
        const nisargUser = new User({
            name: 'Nisarg Parmar',
            email: 'nisarg2005@gmail.com',
            password: nisargPassword,
            role: 'Employee'
        });
        await nisargUser.save();
        console.log(`Created Employee user: ${nisargUser.email} (pass: nisarg123)`);

        // 3. Seed Leave Balance for Employee
        console.log('Seeding Leave Balance...');
        const currentYear = new Date().getFullYear();
        const leaveBalance = new LeaveBalance({
            user: employeeUser._id,
            year: currentYear,
            casualLeave: { total: 12, used: 2 },
            sickLeave: { total: 12, used: 1 },
            earnedLeave: { total: 10, used: 0 },
            maternityLeave: { total: 182, used: 0 },
            paternityLeave: { total: 5, used: 0 },
            unpaidLeave: { used: 0 }
        });
        await leaveBalance.save();

        const leaveBalance2 = new LeaveBalance({
            user: nisargUser._id,
            year: currentYear,
            casualLeave: { total: 12, used: 0 },
            sickLeave: { total: 12, used: 0 },
            earnedLeave: { total: 10, used: 0 },
            maternityLeave: { total: 182, used: 0 },
            paternityLeave: { total: 5, used: 0 },
            unpaidLeave: { used: 0 }
        });
        await leaveBalance2.save();
        console.log('Seeding Leave Balance complete.');

        // 4. Seed Holidays
        console.log('Seeding Holidays...');
        const holidays = [
            {
                date: new Date(`${currentYear}-01-14`),
                name: 'Makar Sankranti',
                year: currentYear,
                description: 'Festival of Kites'
            },
            {
                date: new Date(`${currentYear}-01-26`),
                name: 'Republic Day',
                year: currentYear,
                description: 'Republic Day of India'
            },
            {
                date: new Date(`${currentYear}-08-15`),
                name: 'Independence Day',
                year: currentYear,
                description: 'Independence Day of India'
            },
            {
                date: new Date(`${currentYear}-10-02`),
                name: 'Gandhi Jayanti',
                year: currentYear,
                description: 'Birthday of Mahatma Gandhi'
            },
            {
                date: new Date(`${currentYear}-12-25`),
                name: 'Christmas',
                year: currentYear,
                description: 'Celebration of Christmas'
            }
        ];
        await Holiday.insertMany(holidays);
        console.log('Seeding Holidays complete.');

        // 5. Seed Attendance for Employees (current month)
        console.log('Seeding Attendance...');
        const now = new Date();
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
        const attendanceDocs = [];
        
        // Seed 15 days of attendance
        for (let i = 0; i < 15; i++) {
            const date = new Date(startOfMonth);
            date.setDate(startOfMonth.getDate() + i);
            
            // Skip Sundays (day = 0)
            if (date.getDay() === 0) continue;

            const checkIn = new Date(date);
            checkIn.setHours(9, 0, 0); // 9:00 AM
            
            const checkOut = new Date(date);
            checkOut.setHours(17, 0, 0); // 5:00 PM

            attendanceDocs.push({
                user: employeeUser._id,
                date: date,
                status: 'Present',
                checkInTime: checkIn,
                checkOutTime: checkOut,
                isLate: false
            });

            attendanceDocs.push({
                user: nisargUser._id,
                date: date,
                status: 'Present',
                checkInTime: checkIn,
                checkOutTime: checkOut,
                isLate: false
            });
        }
        await Attendance.insertMany(attendanceDocs);
        console.log(`Seeded ${attendanceDocs.length} attendance records.`);

        // 6. Seed Leaves
        console.log('Seeding Leaves...');
        const approvedLeave = new Leave({
            user: employeeUser._id,
            leaveType: 'Sick',
            daysCount: 2,
            startDate: new Date(now.getFullYear(), now.getMonth(), 18),
            endDate: new Date(now.getFullYear(), now.getMonth(), 19),
            reason: 'Recovering from fever',
            status: 'Approved',
            adminRemark: 'Approved by HR'
        });
        await approvedLeave.save();

        const pendingLeave = new Leave({
            user: employeeUser._id,
            leaveType: 'Casual',
            daysCount: 1,
            startDate: new Date(now.getFullYear(), now.getMonth(), 24),
            endDate: new Date(now.getFullYear(), now.getMonth(), 24),
            reason: 'Personal work',
            status: 'Pending'
        });
        await pendingLeave.save();

        const approvedLeaveNisarg = new Leave({
            user: nisargUser._id,
            leaveType: 'Sick',
            daysCount: 2,
            startDate: new Date(now.getFullYear(), now.getMonth(), 18),
            endDate: new Date(now.getFullYear(), now.getMonth(), 19),
            reason: 'Recovering from fever',
            status: 'Approved',
            adminRemark: 'Approved by HR'
        });
        await approvedLeaveNisarg.save();

        const pendingLeaveNisarg = new Leave({
            user: nisargUser._id,
            leaveType: 'Casual',
            daysCount: 1,
            startDate: new Date(now.getFullYear(), now.getMonth(), 24),
            endDate: new Date(now.getFullYear(), now.getMonth(), 24),
            reason: 'Personal work',
            status: 'Pending'
        });
        await pendingLeaveNisarg.save();
        console.log('Seeding Leaves complete.');

        // 7. Seed Notices (Announcements)
        console.log('Seeding Notices...');
        const notices = [
            {
                title: 'Welcome to the New OHRM System!',
                description: 'We are excited to launch our online HR portal. Employees can now mark attendance, request leaves, download payslips, and check company announcements here.',
                date: new Date(),
                postedBy: hrUser._id
            },
            {
                title: 'Holiday Notice: Upcoming Office Closure',
                description: 'Please note that the office will be closed on upcoming national holidays. Check the holiday calendar page for specific dates.',
                date: new Date(Date.now() - 24 * 60 * 60 * 1000), // Yesterday
                postedBy: hrUser._id
            }
        ];
        await Notice.insertMany(notices);
        console.log('Seeding Notices complete.');

        // 8. Seed Payroll Entry for Employee
        console.log('Seeding Payroll...');
        const monthString = `${String(now.getMonth() + 1).padStart(2, '0')}-${now.getFullYear()}`;
        const payroll = new Payroll({
            user: employeeUser._id,
            salary: 60000,
            status: 'Pending',
            payMonth: monthString,
            deductions: 0,
            netSalary: 0,
            attendanceDays: attendanceDocs.length
        });
        await payroll.save();

        const payroll2 = new Payroll({
            user: nisargUser._id,
            salary: 50000,
            status: 'Pending',
            payMonth: monthString,
            deductions: 0,
            netSalary: 0,
            attendanceDays: attendanceDocs.length / 2
        });
        await payroll2.save();
        console.log(`Seeded pending payroll entry for ${monthString}.`);

        console.log('All database seeding completed successfully!');
        process.exit(0);
    } catch (err) {
        console.error('Error seeding data:', err);
        process.exit(1);
    }
};

seedData();

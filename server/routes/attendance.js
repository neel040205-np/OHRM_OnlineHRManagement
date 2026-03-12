const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const Attendance = require('../models/Attendance');

const Leave = require('../models/Leave');
const Holiday = require('../models/Holiday');

// Mark Attendance (Check-in / Check-out)
router.post('/mark', auth, async (req, res) => {
    try {
        const { type } = req.body; // 'check-in' or 'check-out'
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        let attendance = await Attendance.findOne({
            user: req.user.id,
            date: { $gte: today, $lt: new Date(today.getTime() + 24 * 60 * 60 * 1000) }
        });

        if (type === 'check-in') {
            if (attendance) {
                return res.status(400).json({ msg: 'Already checked in today' });
            }

            const now = new Date();
            const hour = now.getHours();
            const minutes = now.getMinutes();

            let status = 'Present';
            let isLate = false;

            // Check-in Rules
            if (hour > 10 || (hour === 10 && minutes > 0)) {
                // After 10:00 AM -> Absent
                status = 'Absent';
            } else if (hour > 9 || (hour === 9 && minutes > 30)) {
                // Between 9:30 AM and 10:00 AM -> Half-day
                status = 'Half-day';
            }

            attendance = new Attendance({
                user: req.user.id,
                date: now,
                checkInTime: now,
                status: status,
                isLate: isLate
            });
            await attendance.save();

        } else if (type === 'check-out') {
            if (!attendance) {
                return res.status(400).json({ msg: 'Have not checked in yet' });
            }

            const checkOutTime = new Date();
            attendance.checkOutTime = checkOutTime;

            // Check-Out Rules (Duration)
            if (attendance.checkInTime) {
                const durationMs = checkOutTime - new Date(attendance.checkInTime);
                const durationHours = durationMs / (1000 * 60 * 60);

                if (durationHours < 7) {
                    attendance.status = 'Half-day';
                }
            }

            await attendance.save();
        } else {
            return res.status(400).json({ msg: 'Invalid type' });
        }

        res.json(attendance);

    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});


// Get Monthly Attendance Status
router.get('/monthly-status', auth, async (req, res) => {
    try {
        const { month, year } = req.query;

        if (!month || !year) {
            return res.status(400).json({ msg: 'Please provide month and year' });
        }

        const startDate = new Date(year, month, 1);
        const endDate = new Date(year, parseInt(month) + 1, 0);
        endDate.setHours(23, 59, 59, 999);

        // Fetch Attendance
        const attendance = await Attendance.find({
            user: req.user.id,
            date: { $gte: startDate, $lte: endDate }
        });

        // Fetch Approved Leaves
        // We need to check for overlaps with the requested month
        // A leave might start before the month and end in it, or start in it and end after, or be fully contained
        const leaves = await Leave.find({
            user: req.user.id,
            status: 'Approved',
            $or: [
                { startDate: { $gte: startDate, $lte: endDate } },
                { endDate: { $gte: startDate, $lte: endDate } },
                { startDate: { $lt: startDate }, endDate: { $gt: endDate } }
            ]
        });

        // Fetch Holidays
        const holidays = await Holiday.find({
            date: { $gte: startDate, $lte: endDate }
        });

        res.json({
            attendance,
            leaves,
            holidays
        });

    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// Get My Attendance
router.get('/my-attendance', auth, async (req, res) => {
    try {
        const attendance = await Attendance.find({ user: req.user.id }).sort({ date: -1 });
        res.json(attendance);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// Get All Attendance (HR)
router.get('/all', auth, async (req, res) => {
    try {
        if (req.user.role !== 'HR') {
            return res.status(401).json({ msg: 'Not authorized' });
        }
        const attendance = await Attendance.find().populate('user', ['name', 'email']).sort({ date: -1 });
        res.json(attendance);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

module.exports = router;

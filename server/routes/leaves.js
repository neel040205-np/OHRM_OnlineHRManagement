const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth'); // Check creating this middleware
const Leave = require('../models/Leave');
const User = require('../models/User');

// Middleware to verify token (Will create this shortly if not exists - assuming standard JWT verify)
// Actually I need to create the auth middleware first or define it here.
// I'll create a dedicated middleware file in next step.

const LeaveBalance = require('../models/LeaveBalance');
const { calculateLeaveDays } = require('../utils/leaveCalculations');

// Calculate Leave Days (Dry Run)
router.post('/calculate', auth, async (req, res) => {
    try {
        const { startDate, endDate } = req.body;
        const calculation = await calculateLeaveDays(startDate, endDate, req.user.id);
        res.json(calculation);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// Helper: Get Financial Year Start Year (April to March)
// If Month is Jan(0), Feb(1), Mar(2) -> FY is (Year - 1)
// If Month is Apr(3) ... Dec(11) -> FY is (Year)
const getFinancialYear = (date) => {
    const d = new Date(date);
    if (d.getMonth() >= 3) {
        return d.getFullYear();
    }
    return d.getFullYear() - 1;
};

// Helper: Get or Create Leave Balance with Carry Over Logic
const getOrCreateBalance = async (userId, fyYear) => {
    let balance = await LeaveBalance.findOne({ user: userId, year: fyYear });
    if (!balance) {
        // Carry Over Logic
        const prevYear = fyYear - 1;
        const prevBalance = await LeaveBalance.findOne({ user: userId, year: prevYear });

        let newCasualTotal = 12; // Reset CL to 12
        let newSickTotal = 12;   // Default SL

        if (prevBalance) {
            // Sick Leave Carry Over: Add remaining SL from previous year
            const remainingSick = prevBalance.sickLeave.total - prevBalance.sickLeave.used;
            if (remainingSick > 0) {
                newSickTotal += remainingSick;
            }
        }

        balance = new LeaveBalance({
            user: userId,
            year: fyYear,
            casualLeave: { total: newCasualTotal, used: 0 },
            sickLeave: { total: newSickTotal, used: 0 },
            earnedLeave: { total: 0, used: 0 }, // Should be calculated
            maternityLeave: { total: 182, used: 0 },
            paternityLeave: { total: 5, used: 0 },
            unpaidLeave: { used: 0 }
        });
        await balance.save();
    }
    return balance;
};

// Apply for Leave (Employee)
router.post('/apply', auth, async (req, res) => {
    try {
        const { leaveType, startDate, endDate, reason } = req.body;
        const userId = req.user.id;

        // Determine Financial Year based on Start Date
        const currentYear = getFinancialYear(startDate);

        // 1. Calculate Days (Sandwich Policy)
        const calculation = await calculateLeaveDays(startDate, endDate, userId);
        const { daysCount, sandwichExtraDays } = calculation;

        if (daysCount <= 0) {
            return res.status(400).json({ msg: 'Invalid date range' });
        }

        // Casual Leave Duration Limit
        if (leaveType === 'Casual' && daysCount > 3) {
            return res.status(400).json({ msg: 'Casual Leave cannot exceed 3 days at a time. Please split your request or use another leave type.' });
        }

        // CL/SL Combination Restriction
        if (leaveType === 'Casual' || leaveType === 'Sick') {
            const conflictingType = leaveType === 'Casual' ? 'Sick' : 'Casual';

            // Check for adjacent leaves of conflicting type
            // Range to check: [StartDate - 1 day, EndDate + 1 day]
            const startCheck = new Date(startDate);
            startCheck.setDate(startCheck.getDate() - 1);

            const endCheck = new Date(endDate);
            endCheck.setDate(endCheck.getDate() + 1);

            const conflict = await Leave.findOne({
                user: userId,
                leaveType: conflictingType,
                status: { $in: ['Approved', 'Pending'] },
                startDate: { $lte: endCheck },
                endDate: { $gte: startCheck }
            });

            if (conflict) {
                return res.status(400).json({ msg: `Casual Leave and Sick Leave cannot be combined. You have an adjacent or overlapping ${conflictingType} Leave.` });
            }
        }

        // Overlap Check (Prevent Duplicate Applications)
        const existingLeave = await Leave.findOne({
            user: userId,
            status: { $in: ['Pending', 'Approved'] },
            $or: [
                { startDate: { $lte: endDate }, endDate: { $gte: startDate } }
            ]
        });

        if (existingLeave) {
            return res.status(400).json({ msg: 'You have already applied for leave on these dates.' });
        }

        // 2. Check Balance
        let balance = await getOrCreateBalance(userId, currentYear);

        const typeMap = {
            'Sick': 'sickLeave',
            'Casual': 'casualLeave',
            'Earned': 'earnedLeave',
            'Maternity': 'maternityLeave',
            'Paternity': 'paternityLeave',
            'Unpaid': 'unpaidLeave'
        };

        const balanceField = typeMap[leaveType];

        if (balanceField && balanceField !== 'unpaidLeave') {
            const quota = balance[balanceField];

            // Check pending leaves to avoid over-drafting
            const pendingLeaves = await Leave.find({
                user: userId,
                status: 'Pending',
                leaveType: leaveType
            });

            const pendingDays = pendingLeaves.reduce((sum, l) => sum + l.daysCount, 0);

            if (quota.used + pendingDays + daysCount > quota.total) {
                return res.status(400).json({
                    msg: `Insufficient ${leaveType} balance. Total: ${quota.total}, Used: ${quota.used}, Pending: ${pendingDays}, Requested: ${daysCount}`
                });
            }
        }

        // 3. Create Leave Request
        const newLeave = new Leave({
            user: userId,
            leaveType,
            startDate,
            endDate,
            reason,
            daysCount
        });

        const leave = await newLeave.save();

        res.json({
            leave,
            msg: sandwichExtraDays > 0 ? `Note: ${sandwichExtraDays} extra days added due to Sandwich Policy.` : 'Leave applied successfully'
        });

    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// Get My Leaves (Employee)
router.get('/my-leaves', auth, async (req, res) => {
    try {
        const leaves = await Leave.find({ user: req.user.id }).sort({ createdAt: -1 });
        res.json(leaves);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// Get All Leaves (HR)
router.get('/all', auth, async (req, res) => {
    try {
        // Check if HR
        if (req.user.role !== 'HR') {
            return res.status(401).json({ msg: 'Not authorized' });
        }
        const leaves = await Leave.find().populate('user', ['name', 'email']);

        // Fetch balances for all users in the leaves list
        // Optimization: Get unique user IDs
        const userIds = [...new Set(leaves.map(l => l.user._id))];
        const currentYear = getFinancialYear(new Date());

        const balances = await LeaveBalance.find({
            user: { $in: userIds },
            year: currentYear
        });

        // Map balances to a dictionary for easy lookup
        const balanceMap = {};
        balances.forEach(b => {
            balanceMap[b.user.toString()] = b;
        });

        // Attach balance info to each leave object
        // Since Leave is a Mongoose document, we need to convert to object or use .lean() initially.
        // Let's map to a new array.
        const leavesWithBalance = leaves.map(leave => {
            const leaveObj = leave.toObject();
            leaveObj.userBalance = balanceMap[leave.user._id.toString()] || null;
            return leaveObj;
        });

        res.json(leavesWithBalance);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// Get Leave Balance (Employee)
router.get('/balance', auth, async (req, res) => {
    try {
        // Use current date to decide which FY balance to show
        const currentYear = getFinancialYear(new Date());
        let balance = await getOrCreateBalance(req.user.id, currentYear);
        res.json(balance);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// Update Leave Status (HR)
router.put('/:id', auth, async (req, res) => {
    try {
        if (req.user.role !== 'HR') {
            return res.status(401).json({ msg: 'Not authorized' });
        }
        const { status, adminRemark } = req.body;
        let leave = await Leave.findById(req.params.id);
        if (!leave) return res.status(404).json({ msg: 'Leave not found' });

        const previousStatus = leave.status;
        leave.status = status;
        if (adminRemark) leave.adminRemark = adminRemark;

        await leave.save();

        // Update Balance if status changes to Approved
        const year = getFinancialYear(leave.startDate);

        if (status === 'Approved' && previousStatus !== 'Approved') {
            let balance = await getOrCreateBalance(leave.user, year);

            const typeMap = {
                'Sick': 'sickLeave',
                'Casual': 'casualLeave',
                'Earned': 'earnedLeave',
                'Maternity': 'maternityLeave',
                'Paternity': 'paternityLeave',
                'Unpaid': 'unpaidLeave'
            };

            const balanceField = typeMap[leave.leaveType];
            if (balanceField) {
                balance[balanceField].used += leave.daysCount;
                await balance.save();
            }
        }

        // Handle Reversal (Approved -> Rejected/Cancelled)
        if (previousStatus === 'Approved' && status !== 'Approved') {
            let balance = await getOrCreateBalance(leave.user, year);
            if (balance) {
                const typeMap = {
                    'Sick': 'sickLeave',
                    'Casual': 'casualLeave',
                    'Earned': 'earnedLeave',
                    'Maternity': 'maternityLeave',
                    'Paternity': 'paternityLeave',
                    'Unpaid': 'unpaidLeave'
                };
                const balanceField = typeMap[leave.leaveType];
                if (balanceField) {
                    balance[balanceField].used -= leave.daysCount;
                    if (balance[balanceField].used < 0) balance[balanceField].used = 0;
                    await balance.save();
                }
            }
        }

        res.json(leave);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

module.exports = router;

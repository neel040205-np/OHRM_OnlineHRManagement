const Holiday = require('../models/Holiday');
const Leave = require('../models/Leave');

// Helper to check if a date is a weekend (Saturday or Sunday)
const isWeekend = (date) => {
    const day = date.getDay();
    return day === 0 || day === 6; // 0 = Sunday, 6 = Saturday
};

// Helper to check if a date is a holiday
const isHoliday = (date, holidays) => {
    return holidays.some(h => new Date(h.date).toDateString() === date.toDateString());
};

/**
 * Calculate the number of leave days considering Sandwich Rule
 * @param {Date} startDate 
 * @param {Date} endDate 
 * @param {string} userId 
 */
const calculateLeaveDays = async (startDate, endDate, userId) => {
    let start = new Date(startDate);
    let end = new Date(endDate);

    // Normalize time to midnight
    start.setHours(0, 0, 0, 0);
    end.setHours(0, 0, 0, 0);

    // Fetch holidays in the range (plus some buffer for sandwich check)
    // Actually for sandwich check we need to look at ADJACENT days.

    // 1. Calculate nominal days (inclusive)
    let totalDays = 0;
    let currentDate = new Date(start);
    const holidays = await Holiday.find({
        date: {
            $gte: new Date(new Date(start).setDate(start.getDate() - 10)),
            $lte: new Date(new Date(end).setDate(end.getDate() + 10))
        }
    });

    // Basic Duration
    const duration = (end - start) / (1000 * 60 * 60 * 24) + 1;

    // 2. Sandwich Rule Logic
    // If Start Date is a Monday (or day after holiday), check if previous working day was a leave.
    // If End Date is a Friday (or day before holiday), check if next working day is a leave.

    // However, the rule usually applies if YOU take leave on both sides of a holiday/weekend.
    // So we need to look at the continuous block of "Off" days.

    // Step 1: Find the effective start and end of the "Leave Block" including adjacent weekends/holidays
    // We are only looking for "sandwiched" non-working days WITHIN the requested period first.

    // BUT the requested period `start` to `end` is what the user *asked* for.
    // If user asks M-F, it's 5 days.
    // If user asks Fri, and then asks Mon.
    // Case A: User asks for Fri-Mon (4 days). The range covers Sat/Sun.
    // Case B: User asks Fri. Later asks Mon. This requires checking existing leaves.

    // For this implementation, let's assume we calculate for the *current request* primarily,
    // but we SHOULD check if this request *connects* to an existing leave over a weekend.

    // Let's keep it simple first: Count all days in range as leave, unless there is a specific exception.
    // In Sandwich policy, weekends/holidays WITHIN the leave period ARE leave.
    // So if I take Fri to Mon, Sat/Sun ARE leaves. Result = 4 days.
    // If I take Mon to Fri, Sat/Sun before/after are NOT leaves (usually).

    // So, simply counting days from Start to End (inclusive) covers the "Internal Sandwich".
    // Fri (Start) -> Mon (End) = 4 days. Correct.

    // The complex part is "External Sandwich": 
    // User takes Fri (1 day). Then takes Mon (1 day).
    // When applying for Mon, we check if Fri was Leave. If yes, we retroactive charge Sat/Sun? 
    // OR we just warn them?

    // For MVP/Common practice: 
    // 1. Any public holiday/weekend falling *between* start and end date of a SINGLE application is counted.
    // 2. Extensions: If strictly enforcing, we check adjacent days.

    // Let's implement #1 (Internal Sandwich) + #2 (External Sandwich Check).

    // Check previous day:
    const prevDay = new Date(start);
    prevDay.setDate(prevDay.getDate() - 1);

    // Check next day:
    const nextDay = new Date(end);
    nextDay.setDate(nextDay.getDate() + 1);

    // Function to check if a day is "Non-Working" (Weekend or Holiday)
    const isNonWorking = (d) => isWeekend(d) || isHoliday(d, holidays);

    // Walk backwards from Start to find the "Real Start" of the continuous break
    let realStart = new Date(start);
    while (isNonWorking(new Date(realStart.setDate(realStart.getDate() - 1)))) {
        // Keep moving back
    }
    // Now realStart is at the first non-working day before our leave? 
    // No, we want to find if there is a LEAVE before the gap.

    // Algorithm:
    // 1. Identify "Gap" before Start.
    //    If (Start - 1) is Working Day -> No gap.
    //    If (Start - 1) is Non-Working -> Check (Start - 2)... until Working Day.
    //    Let's say we find a chain of Non-Working days.
    //    Check the Working Day immediately preceding that chain.
    //    If that Working Day is a LEAVE -> Then the chain is "Sandwiched" (partially).

    // 2. Identify "Gap" after End.
    //    Similar logic.

    // 3. If Gap is sandwiched, count those days?
    //    Usually, if I take Fri (Leave), Sat (Off), Sun (Off), Mon (Leave).
    //    Sat/Sun are counted.
    //    When applying for Mon:
    //    We see Sat/Sun are off. Fri was Leave.
    //    So we should count Sat/Sun as well? 
    //    But Fri application already finished.
    //    This implies we need to deduct EXTRA days now.

    // SIMPLIFIED APPROACH for clarity and "No Surprise" (as per plan warning):
    // Just count (End - Start) + 1. 
    // And warn if it bridges.
    // BUT we need to handle "gap filling".

    // Let's search for "adjacent leave".
    // Find last leave that ended before Start.
    const lastLeave = await Leave.findOne({
        user: userId,
        endDate: { $lt: start },
        status: { $in: ['Approved', 'Pending'] }
    }).sort({ endDate: -1 });

    let extraDays = [];

    if (lastLeave) {
        // Check if days between lastLeave.endDate and start are ALL non-working
        let d = new Date(lastLeave.endDate);
        d.setDate(d.getDate() + 1); // Day after last leave

        let gapDays = [];
        let isSandwiched = true;

        while (d < start) {
            if (!isNonWorking(d)) {
                isSandwiched = false;
                break;
            }
            gapDays.push(new Date(d));
            d.setDate(d.getDate() + 1);
        }

        if (isSandwiched && gapDays.length > 0) {
            // These gap days should be counted!
            // We should check if they weren't already counted (unlikely if they are gaps)
            extraDays = [...extraDays, ...gapDays];
        }
    }

    // Similarly check next leave (if user is filling a hole?) - Less common but possible.
    // For now, let's stick to "Backward Sandwich" (connecting to past leave) and "Internal Sandwich".

    // Internal Sandwich is automatic if we count physical days.
    let daysCount = 0;
    let datesToCharge = [];

    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
        datesToCharge.push(new Date(d));
        daysCount++;
    }

    // Add extra sandwiched days
    datesToCharge = [...datesToCharge, ...extraDays];
    daysCount += extraDays.length;

    return {
        daysCount,
        datesToCharge,
        sandwichExtraDays: extraDays.length
    };
};

module.exports = { calculateLeaveDays };

import React, { useState, useEffect } from 'react';
import axios from 'axios';
import config from '../config';

const AttendanceCalendar = () => {
    const [currentDate, setCurrentDate] = useState(new Date());
    const [attendanceData, setAttendanceData] = useState({ attendance: [], leaves: [], holidays: [] });
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        fetchMonthlyStatus();
    }, [currentDate]);

    const fetchMonthlyStatus = async () => {
        setLoading(true);
        try {
            const token = localStorage.getItem('token');
            const month = currentDate.getMonth();
            const year = currentDate.getFullYear();
            const res = await axios.get(`${config.API_URL}/api/attendance/monthly-status?month=${month}&year=${year}`, {
                headers: { 'x-auth-token': token }
            });
            setAttendanceData(res.data);
        } catch (err) {
            console.error("Error fetching attendance status:", err);
        } finally {
            setLoading(false);
        }
    };

    const getDaysInMonth = (year, month) => {
        return new Date(year, month + 1, 0).getDate();
    };

    const getFirstDayOfMonth = (year, month) => {
        return new Date(year, month, 1).getDay();
    };

    const prevMonth = () => {
        setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
    };

    const nextMonth = () => {
        setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
    };

    const isSameDate = (date1, date2) => {
        return date1.getDate() === date2.getDate() &&
            date1.getMonth() === date2.getMonth() &&
            date1.getFullYear() === date2.getFullYear();
    };

    const getDayStatus = (day) => {
        const dateToCheck = new Date(currentDate.getFullYear(), currentDate.getMonth(), day);
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        // Future dates
        if (dateToCheck > today) return 'future';

        const isHoliday = attendanceData.holidays.some(h => isSameDate(new Date(h.date), dateToCheck));
        if (isHoliday) return 'holiday';

        // Check Weekend
        const dayOfWeek = dateToCheck.getDay();
        if (dayOfWeek === 0 || dayOfWeek === 6) return 'weekend';

        // Check Leaves
        const isLeave = attendanceData.leaves.some(l => {
            const start = new Date(l.startDate);
            const end = new Date(l.endDate);
            start.setHours(0, 0, 0, 0);
            end.setHours(23, 59, 59, 999);
            return dateToCheck >= start && dateToCheck <= end;
        });
        if (isLeave) return 'leave';

        // Check Attendance
        const attendanceRecord = attendanceData.attendance.find(a => isSameDate(new Date(a.date), dateToCheck));
        if (attendanceRecord) {
            return attendanceRecord.status === 'Present' ? 'present' : 'absent';
        }

        // If past date and no record found
        // Weekends? (Assuming Sunday is off, or relying on Holidays)
        // For simplicity, if it's a past weekday and no attendance/leave/holiday, mark as absent or just empty?
        // User asked for "Green if present, Red if not, Gray if leave/holiday"
        // I'll mark as absent (Red) if it's not a future date, not a holiday, not a leave, and not present.
        return 'absent';
    };

    const renderCalendarDays = () => {
        const daysInMonth = getDaysInMonth(currentDate.getFullYear(), currentDate.getMonth());
        const firstDay = getFirstDayOfMonth(currentDate.getFullYear(), currentDate.getMonth());
        const days = [];

        // Empty slots for previous month
        for (let i = 0; i < firstDay; i++) {
            days.push(<div key={`empty-${i}`} className="h-10 sm:h-12 md:h-16 border bg-gray-50"></div>);
        }

        for (let day = 1; day <= daysInMonth; day++) {
            const status = getDayStatus(day);
            let bgColor = 'bg-white';
            let textColor = 'text-gray-700';
            let statusText = '';

            if (status === 'present') {
                bgColor = 'bg-green-200';
                textColor = 'text-green-800';
                statusText = 'P';
            } else if (status === 'absent') {
                bgColor = 'bg-red-200';
                textColor = 'text-red-800';
                statusText = 'A';
            } else if (status === 'leave') {
                bgColor = 'bg-gray-300';
                textColor = 'text-gray-800';
                statusText = 'Office Leave';
            } else if (status === 'holiday') {
                bgColor = 'bg-gray-100'; // Light base
                // We will add a custom style for stripes below in the div
                textColor = 'text-gray-800';
                statusText = 'Holiday';
            }

            const isHoliday = status === 'holiday';
            const holidayStyle = isHoliday ? {
                backgroundImage: 'repeating-linear-gradient(45deg, #e5e7eb, #e5e7eb 10px, #f3f4f6 10px, #f3f4f6 20px)'
            } : {};

            days.push(
                <div
                    key={day}
                    className={`h-10 sm:h-12 md:h-16 border flex flex-col items-center justify-center ${bgColor} relative group`}
                    style={holidayStyle}
                >
                    <span className={`font-semibold ${textColor}`}>{day}</span>
                    {statusText && <span className="text-xs">{statusText}</span>}

                    {/* Tooltip for details (optional enhancement) */}
                    {/* <div className="absolute bottom-0 left-0 w-full bg-black text-white text-xs hidden group-hover:block p-1 z-10">
                        {status}
                    </div> */}
                </div>
            );
        }

        return days;
    };

    const monthNames = ["January", "February", "March", "April", "May", "June",
        "July", "August", "September", "October", "November", "December"
    ];

    return (
        <div className="bg-white p-6 rounded-lg shadow-lg mt-8">
            <h2 className="text-xl font-bold mb-4">Check Attendance</h2>

            <div className="flex justify-between items-center mb-4">
                <button onClick={prevMonth} className="px-3 py-1 bg-gray-200 rounded hover:bg-gray-300">&lt;</button>
                <h3 className="text-lg font-semibold">{monthNames[currentDate.getMonth()]} {currentDate.getFullYear()}</h3>
                <button onClick={nextMonth} className="px-3 py-1 bg-gray-200 rounded hover:bg-gray-300">&gt;</button>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center font-semibold mb-2">
                <div className="text-red-500">Sun</div>
                <div>Mon</div>
                <div>Tue</div>
                <div>Wed</div>
                <div>Thu</div>
                <div>Fri</div>
                <div>Sat</div>
            </div>

            <div className="grid grid-cols-7 gap-1">
                {loading ? <div className="col-span-7 py-10 text-center">Loading...</div> : renderCalendarDays()}
            </div>

            <div className="mt-4 flex gap-4 text-sm justify-center">
                <div className="flex items-center gap-1"><div className="w-4 h-4 bg-green-200 border"></div> Present</div>
                <div className="flex items-center gap-1"><div className="w-4 h-4 bg-red-200 border"></div> Absent</div>
                <div className="flex items-center gap-1"><div className="w-4 h-4 bg-gray-300 border"></div> Office Leave</div>
                <div className="flex items-center gap-1">
                    <div className="w-4 h-4 border" style={{ backgroundImage: 'repeating-linear-gradient(45deg, #e5e7eb, #e5e7eb 5px, #f3f4f6 5px, #f3f4f6 10px)' }}></div>
                    Holiday
                </div>
                <div className="flex items-center gap-1"><div className="w-4 h-4 bg-white border"></div> Weekend</div>
            </div>
        </div>
    );
};

export default AttendanceCalendar;

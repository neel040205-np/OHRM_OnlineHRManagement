const mongoose = require('mongoose');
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

const seedHolidays = async () => {
    try {
        await connectDB();

        const holidays = [
            {
                date: new Date('2026-01-14'), // 14 Jan 2026 (Using 2026 as per current context dates)
                name: 'Makar Sankranti',
                year: 2026,
                description: 'Festival of Kites'
            },
            {
                date: new Date('2026-01-26'), // 26 Jan 2026
                name: 'Republic Day',
                year: 2026,
                description: 'Republic Day of India'
            }
        ];

        for (const h of holidays) {
            const exists = await Holiday.findOne({ date: h.date });
            if (!exists) {
                await new Holiday(h).save();
                console.log(`Added holiday: ${h.name}`);
            } else {
                console.log(`Holiday already exists: ${h.name}`);
            }
        }

        console.log('Holidays seeded');
        process.exit();
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
};

seedHolidays();

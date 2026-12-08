require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const Doctor = require('./models/Doctor');
const User = require('./models/User');

const seedData = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to MongoDB for seeding...');

    // Seed at least 3 doctors (one with isAvailable: false)
    const doctors = [
      {
        name: 'Dr. Aarav Patel',
        specialization: 'Cardiology',
        consultationFee: 500,
        isAvailable: true,
      },
      {
        name: 'Dr. Meera Shah',
        specialization: 'Dermatology',
        consultationFee: 400,
        isAvailable: true,
      },
      {
        name: 'Dr. Rohan Desai',
        specialization: 'Orthopedics',
        consultationFee: 600,
        isAvailable: false,
      },
    ];

    const existingDoctors = await Doctor.countDocuments();
    if (existingDoctors === 0) {
      await Doctor.insertMany(doctors);
      console.log('Seeded 3 doctors (2 available, 1 unavailable).');
    } else {
      console.log(`Doctors collection already has ${existingDoctors} records. Skipping doctor seed.`);
    }

    // Seed a doctor login account directly in MongoDB (role: 'doctor')
    const doctorEmail = 'doctor@medislot.com';
    const existingDoctorUser = await User.findOne({ email: doctorEmail });
    if (!existingDoctorUser) {
      const hashedPassword = await bcrypt.hash('Doctor@123', 10);
      await User.create({
        name: 'Dr. Aarav Patel',
        email: doctorEmail,
        password: hashedPassword,
        phone: '9876543210',
        role: 'doctor',
      });
      console.log('Seeded doctor login user: doctor@medislot.com / Doctor@123');
    } else {
      console.log('Doctor login user already exists.');
    }

    await mongoose.disconnect();
    console.log('Seeding complete.');
    process.exit(0);
  } catch (err) {
    console.error('Seeding failed:', err.message);
    process.exit(1);
  }
};

seedData();

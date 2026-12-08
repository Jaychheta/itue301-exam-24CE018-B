const express = require('express');
const Appointment = require('../models/Appointment');
const Doctor = require('../models/Doctor');
const authGuard = require('../middleware/authGuard');
const authorize = require('../middleware/authorize');
const validateAppointment = require('../middleware/validateAppointment');
const appointmentEvents = require('../events/appointmentEvents');

const router = express.Router();

const STATUS_PROGRESSION = ['booked', 'checked-in', 'in-consultation', 'completed'];

const toUtcMidnight = (dateInput) => {
  const d = new Date(dateInput);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
};

// POST /api/v1/appointments (Patient)
router.post(
  '/',
  authGuard,
  authorize('patient'),
  validateAppointment,
  async (req, res, next) => {
    try {
      const { doctorId, date, timeSlot, visitType = 'in-person' } = req.body;

      const doctor = await Doctor.findById(doctorId);
      if (!doctor || !doctor.isAvailable) {
        return res.status(400).json({
          success: false,
          message: 'Selected doctor does not exist or is currently unavailable.',
        });
      }

      const normalizedDate = toUtcMidnight(date);

      const existingBooking = await Appointment.findOne({
        doctorId,
        date: normalizedDate,
        timeSlot,
        status: { $ne: 'cancelled' },
      });

      if (existingBooking) {
        return res.status(409).json({
          success: false,
          message: 'This time slot is already booked for the selected doctor.',
        });
      }

      // Compute fee on the server, ignoring any fee sent by the client.
      const fee =
        visitType === 'video'
          ? Math.round(doctor.consultationFee * 0.8)
          : doctor.consultationFee;

      const appointmentNo = `MS${Date.now()}${Math.floor(100 + Math.random() * 900)}`;

      const appointment = await Appointment.create({
        appointmentNo,
        patientId: req.user.id,
        doctorId,
        date: normalizedDate,
        timeSlot,
        visitType,
        fee,
        status: 'booked',
      });

      // Emit event asynchronously without blocking the 201 response.
      appointmentEvents.emit('appointment-booked', {
        appointmentNo: appointment.appointmentNo,
        doctorName: doctor.name,
        date: normalizedDate.toISOString().split('T')[0],
        timeSlot: appointment.timeSlot,
      });

      return res.status(201).json({
        success: true,
        data: appointment,
      });
    } catch (err) {
      return next(err);
    }
  }
);

// GET /api/v1/appointments (Doctor - list all appointments for status management)
router.get('/', authGuard, authorize('doctor'), async (req, res, next) => {
  try {
    const appointments = await Appointment.find()
      .sort({ date: -1 })
      .populate('patientId', 'name email phone')
      .populate('doctorId', 'name specialization');

    return res.status(200).json({
      success: true,
      data: appointments,
    });
  } catch (err) {
    return next(err);
  }
});

// GET /api/v1/appointments/my (Patient)
router.get('/my', authGuard, authorize('patient'), async (req, res, next) => {
  try {
    const appointments = await Appointment.find({ patientId: req.user.id })
      .sort({ date: -1 })
      .populate('doctorId', 'name specialization');

    return res.status(200).json({
      success: true,
      data: appointments,
    });
  } catch (err) {
    return next(err);
  }
});

// PATCH /api/v1/appointments/:id/cancel (Owner only)
router.patch('/:id/cancel', authGuard, async (req, res, next) => {
  try {
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found.',
      });
    }

    if (appointment.patientId.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden. You can only cancel your own appointment.',
      });
    }

    if (appointment.status !== 'booked') {
      return res.status(400).json({
        success: false,
        message: 'Only appointments with status "booked" can be cancelled.',
      });
    }

    appointment.status = 'cancelled';
    await appointment.save();
    await appointment.populate('doctorId', 'name specialization');

    return res.status(200).json({
      success: true,
      data: appointment,
    });
  } catch (err) {
    return next(err);
  }
});

// PATCH /api/v1/appointments/:id/status (Doctor only, forward-only progression)
router.patch('/:id/status', authGuard, authorize('doctor'), async (req, res, next) => {
  try {
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found.',
      });
    }

    const currentIndex = STATUS_PROGRESSION.indexOf(appointment.status);
    if (currentIndex === -1 || currentIndex >= STATUS_PROGRESSION.length - 1) {
      return res.status(400).json({
        success: false,
        message: `Cannot advance status from "${appointment.status}".`,
      });
    }

    const nextStatus = STATUS_PROGRESSION[currentIndex + 1];
    if (req.body.status && req.body.status !== nextStatus) {
      return res.status(400).json({
        success: false,
        message: `Invalid status transition. Expected "${nextStatus}" after "${appointment.status}".`,
      });
    }

    appointment.status = nextStatus;
    await appointment.save();

    return res.status(200).json({
      success: true,
      data: appointment,
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;

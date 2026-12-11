const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Name is required'],
    trim: true,
    minlength: [2, 'Name must be at least 2 characters long'],
    maxlength: [50, 'Name cannot exceed 50 characters']
  },
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    trim: true,
    lowercase: true,
    match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/, 'Please provide a valid email address']
  },
  password: {
    type: String,
    required: [true, 'Password is required'],
    minlength: [6, 'Password must be at least 6 characters long']
  },
  role: {
    type: String,
    enum: {
      values: ['tenant', 'landlord', 'admin'],
      message: '{VALUE} is not a valid role'
    },
    default: 'tenant',
  },
  phone: {
    type: String,
    match: [/^\d{10}$/, 'Phone number must be exactly 10 digits']
  },
  profileImage: {
    type: String,
  },
  isActive: {
    type: Boolean,
    default: true,
  },
  emailVerified: {
    type: Boolean,
    default: false,
  },
  lastLogin: {
    type: Date,
  },
  resetPasswordToken: {
    type: String,
  },
  resetPasswordExpires: {
    type: Date,
  },
  notificationPreferences: {
    emailNotifications: {
      type: Boolean,
      default: true,
    },
    rentalRequests: {
      type: Boolean,
      default: true,
    },
    agreementReminders: {
      type: Boolean,
      default: true,
    },
    aiAnalysis: {
      type: Boolean,
      default: false,
    },
  },
  savedProperties: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Property',
    },
  ],
}, { timestamps: true });

module.exports = mongoose.model('User', UserSchema);

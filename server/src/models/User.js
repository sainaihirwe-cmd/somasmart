import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import { ALL_ROLES, LEVELS, LANGUAGES } from '../config/constants.js';

const { Schema } = mongoose;

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, match: /^\S+@\S+\.\S+$/ },
    password: { type: String, required: true, minlength: 8, select: false },
    role: { type: String, enum: ALL_ROLES, default: 'student', index: true },
    isActive: { type: Boolean, default: true, index: true },
    // fine-grained permissions, only meaningful for role 'admin' (super_admin has everything)
    permissions: [{ type: String }],
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    emailVerified: { type: Boolean, default: false },
    phone: { type: String, trim: true, maxlength: 30 },
    avatarUrl: { type: String },
    bio: { type: String, maxlength: 500 },
    language: { type: String, enum: LANGUAGES, default: 'en' },
    // student fields
    level: { type: String, enum: LEVELS },
    year: { type: String },
    district: { type: String, trim: true },
    schoolName: { type: String, trim: true },
    // teacher fields
    subjects: [{ type: Schema.Types.ObjectId, ref: 'Subject' }],
    notificationPrefs: {
      email: { type: Boolean, default: false },
      inApp: { type: Boolean, default: true },
      exams: { type: Boolean, default: true },
      scholarships: { type: Boolean, default: true },
      studyReminders: { type: Boolean, default: true },
      announcements: { type: Boolean, default: true },
    },
    lastLoginAt: Date,
    // security tokens are stored hashed
    emailVerifyToken: { type: String, select: false },
    emailVerifyExpires: { type: Date, select: false },
    resetToken: { type: String, select: false },
    resetExpires: { type: Date, select: false },
    passwordChangedAt: Date,
    failedLogins: { type: Number, default: 0, select: false },
    lockUntil: { type: Date, select: false },
  },
  { timestamps: true }
);

userSchema.index({ name: 'text', email: 'text' }, { language_override: 'textSearchLanguage' });

userSchema.pre('save', async function hash() {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, process.env.NODE_ENV === 'test' ? 4 : 12);
  if (!this.isNew) this.passwordChangedAt = new Date();
});

userSchema.methods.comparePassword = function comparePassword(plain) {
  return bcrypt.compare(plain, this.password);
};

userSchema.set('toJSON', {
  transform(_doc, ret) {
    delete ret.password; delete ret.emailVerifyToken; delete ret.emailVerifyExpires;
    delete ret.resetToken; delete ret.resetExpires; delete ret.failedLogins; delete ret.lockUntil; delete ret.__v;
    return ret;
  },
});

export const User = mongoose.model('User', userSchema);

import mongoose from 'mongoose';
const { Schema } = mongoose;

const schoolSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 150 },
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    code: { type: String, trim: true, uppercase: true, maxlength: 30 },
    description: { type: String, maxlength: 2000 },
    district: { type: String, trim: true },
    sector: { type: String, trim: true },
    type: { type: String, enum: ['public', 'government-aided', 'private'], default: 'public' },
    levels: [{ type: String, enum: ['O-Level', 'A-Level'] }],
    subjects: [{ type: Schema.Types.ObjectId, ref: 'Subject' }],
    combinations: [{ type: Schema.Types.ObjectId, ref: 'Combination' }],
    email: { type: String, lowercase: true, trim: true },
    phone: String,
    website: String,
    logoUrl: String,
    verificationStatus: { type: String, enum: ['pending', 'verified', 'rejected'], default: 'pending', index: true },
    verificationNote: String,
    verifiedAt: Date,
    verifiedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);
schoolSchema.index({ name: 'text', district: 'text' });
schoolSchema.index({ code: 1 }, { unique: true, sparse: true });

export const School = mongoose.model('School', schoolSchema);

// A user's membership in a school. This is what explicitly lets one user hold different roles in different schools.
const memberSchema = new Schema(
  {
    school: { type: Schema.Types.ObjectId, ref: 'School', required: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    role: { type: String, enum: ['teacher', 'student'], required: true },
    status: { type: String, enum: ['invited', 'pending', 'active', 'removed'], required: true },
    invitedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);
memberSchema.index({ school: 1, user: 1, role: 1 }, { unique: true });
memberSchema.index({ user: 1, status: 1 });

export const SchoolMember = mongoose.model('SchoolMember', memberSchema);

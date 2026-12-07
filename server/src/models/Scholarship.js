import mongoose from 'mongoose';
import { SCHOLARSHIP_APP_STATUSES } from '../config/constants.js';
const { Schema } = mongoose;

const scholarshipSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 250 },
    organization: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, required: true, maxlength: 6000 },
    eligibility: { type: String, maxlength: 4000 },
    educationLevel: { type: String, enum: ['Secondary', 'Undergraduate', 'Masters', 'PhD', 'Vocational', 'Any'], default: 'Any', index: true },
    country: { type: String, trim: true, index: true }, // country where study takes place
    isInternational: { type: Boolean, default: false },
    funding: { type: String, maxlength: 1000 },
    deadline: { type: Date, index: true },
    requiredDocuments: [{ type: String, trim: true }],
    applicationUrl: { type: String, required: true }, // official application URL
    sourceUrl: String, // where the platform staff verified the information
    publishedAt: Date,
    // staff must verify with the official source before marking verified; the UI states this clearly
    verificationStatus: { type: String, enum: ['unverified', 'verified'], default: 'unverified', index: true },
    verifiedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    verifiedAt: Date,
    status: { type: String, enum: ['draft', 'pending', 'published', 'archived'], default: 'draft', index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);
scholarshipSchema.index({ title: 'text', organization: 'text', description: 'text' });
export const Scholarship = mongoose.model('Scholarship', scholarshipSchema);

const appSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    scholarship: { type: Schema.Types.ObjectId, ref: 'Scholarship', required: true },
    status: { type: String, enum: SCHOLARSHIP_APP_STATUSES, default: 'interested' },
    notes: { type: String, maxlength: 2000 },
    appliedAt: Date,
  },
  { timestamps: true }
);
appSchema.index({ user: 1, scholarship: 1 }, { unique: true });
export const ScholarshipApplication = mongoose.model('ScholarshipApplication', appSchema);

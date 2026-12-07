import mongoose from 'mongoose';
import { LEVELS, ALL_YEARS, RESOURCE_TYPES, CURRICULUM_CATEGORIES, LANGUAGES } from '../config/constants.js';
const { Schema } = mongoose;

const resourceSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, maxlength: 2000 },
    type: { type: String, enum: RESOURCE_TYPES, required: true },
    level: { type: String, enum: LEVELS, required: true, index: true },
    year: { type: String, enum: ALL_YEARS },
    subject: { type: Schema.Types.ObjectId, ref: 'Subject', required: true, index: true },
    topic: { type: String, trim: true },
    category: { type: String, enum: CURRICULUM_CATEGORIES, default: 'CBC' },
    language: { type: String, enum: LANGUAGES, default: 'en' }, // original language of the material (never auto-translated)
    // either an uploaded file or an external video/link
    file: {
      url: String,
      publicId: String,
      storage: { type: String, enum: ['cloudinary', 'local'] },
      mimeType: String,
      size: Number,
      originalName: String,
    },
    externalUrl: String,
    uploadedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending', index: true },
    reviewNote: String,
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: Date,
    views: { type: Number, default: 0 },
    downloads: { type: Number, default: 0 },
  },
  { timestamps: true }
);
resourceSchema.index({ title: 'text', description: 'text', topic: 'text' }, { language_override: 'textSearchLanguage' });

export const Resource = mongoose.model('Resource', resourceSchema);

import mongoose from 'mongoose';
import { LEVELS } from '../config/constants.js';
const { Schema } = mongoose;

const subjectSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, unique: true },
    code: { type: String, trim: true, uppercase: true },
    description: String,
    // A subject only applies to the levels listed here (not every subject is taught at every level).
    levels: { type: [{ type: String, enum: LEVELS }], validate: (v) => v.length > 0 },
    topics: [{ type: String, trim: true }],
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);
export const Subject = mongoose.model('Subject', subjectSchema);

// Subject combinations, e.g. A-Level "PCM" (Physics, Chemistry, Mathematics)
const combinationSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, trim: true, uppercase: true, unique: true },
    level: { type: String, enum: LEVELS, default: 'A-Level' },
    subjects: [{ type: Schema.Types.ObjectId, ref: 'Subject' }],
    description: String,
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);
export const Combination = mongoose.model('Combination', combinationSchema);

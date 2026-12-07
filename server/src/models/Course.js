import mongoose from 'mongoose';
import { LEVELS, ALL_YEARS, LANGUAGES } from '../config/constants.js';
const { Schema } = mongoose;

const courseSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 150 },
    description: { type: String, maxlength: 4000 },
    subject: { type: Schema.Types.ObjectId, ref: 'Subject', required: true, index: true },
    level: { type: String, enum: LEVELS, required: true, index: true },
    year: { type: String, enum: ALL_YEARS },
    combination: { type: Schema.Types.ObjectId, ref: 'Combination' },
    language: { type: String, enum: LANGUAGES, default: 'en' },
    objectives: [{ type: String, trim: true }],
    teacher: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    school: { type: Schema.Types.ObjectId, ref: 'School' },
    coverUrl: String,
    status: { type: String, enum: ['draft', 'published', 'archived'], default: 'draft', index: true },
    enrollment: { type: String, enum: ['open', 'approval'], default: 'open' },
    lessonCount: { type: Number, default: 0 },
    enrolledCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);
courseSchema.index({ title: 'text', description: 'text' }, { language_override: 'textSearchLanguage' });

export const Course = mongoose.model('Course', courseSchema);

const lessonSchema = new Schema(
  {
    course: { type: Schema.Types.ObjectId, ref: 'Course', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 150 },
    order: { type: Number, default: 0 },
    topic: { type: String, trim: true },
    objectives: [{ type: String, trim: true }],
    content: { type: String, maxlength: 50000 },
    videoUrl: String,
    resources: [{ type: Schema.Types.ObjectId, ref: 'Resource' }],
    isPublished: { type: Boolean, default: true },
  },
  { timestamps: true }
);
lessonSchema.index({ course: 1, order: 1 });
export const Lesson = mongoose.model('Lesson', lessonSchema);

const enrollmentSchema = new Schema(
  {
    course: { type: Schema.Types.ObjectId, ref: 'Course', required: true },
    student: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    status: { type: String, enum: ['pending', 'active', 'completed', 'removed'], default: 'active' },
    completedLessons: [{ type: Schema.Types.ObjectId, ref: 'Lesson' }],
    progress: { type: Number, default: 0, min: 0, max: 100 },
    completedAt: Date,
    lastLessonAt: Date,
  },
  { timestamps: true }
);
enrollmentSchema.index({ course: 1, student: 1 }, { unique: true });
export const Enrollment = mongoose.model('Enrollment', enrollmentSchema);

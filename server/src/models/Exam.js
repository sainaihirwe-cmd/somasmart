import mongoose from 'mongoose';
import { LEVELS, ALL_YEARS, QUESTION_TYPES, LANGUAGES } from '../config/constants.js';
const { Schema } = mongoose;

const examSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    instructions: { type: String, maxlength: 4000 },
    kind: { type: String, enum: ['exam', 'exercise', 'quiz', 'assignment'], default: 'exam', index: true },
    subject: { type: Schema.Types.ObjectId, ref: 'Subject', required: true, index: true },
    level: { type: String, enum: LEVELS, required: true },
    year: { type: String, enum: ALL_YEARS },
    language: { type: String, enum: LANGUAGES, default: 'en' },
    course: { type: Schema.Types.ObjectId, ref: 'Course' }, // if set, only enrolled students may sit the exam
    school: { type: Schema.Types.ObjectId, ref: 'School' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    durationMinutes: { type: Number, required: true, min: 1, max: 600 },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    passingPercentage: { type: Number, default: 50, min: 0, max: 100 },
    maxAttempts: { type: Number, default: 1, min: 1, max: 20 },
    shuffleQuestions: { type: Boolean, default: false },
    // 'immediate' = after grading, 'after_close' = once the window ends, 'manual' = when teacher releases results
    resultsVisibility: { type: String, enum: ['immediate', 'after_close', 'manual'], default: 'immediate' },
    resultsReleased: { type: Boolean, default: false },
    showExplanations: { type: Boolean, default: true },
    status: { type: String, enum: ['draft', 'published', 'archived'], default: 'draft', index: true },
    totalMarks: { type: Number, default: 0 },
    questionCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);
examSchema.index({ status: 1, startDate: 1, endDate: 1 });
export const Exam = mongoose.model('Exam', examSchema);

const questionSchema = new Schema(
  {
    exam: { type: Schema.Types.ObjectId, ref: 'Exam', required: true, index: true },
    type: { type: String, enum: QUESTION_TYPES, required: true },
    text: { type: String, required: true, maxlength: 4000 },
    options: [{ text: { type: String, required: true, maxlength: 500 } }], // mcq only
    correctOption: { type: Number }, // index into options (mcq)
    correctBoolean: { type: Boolean }, // true_false
    modelAnswer: { type: String, maxlength: 4000 }, // written (for teacher reference)
    marks: { type: Number, required: true, min: 0.5, max: 100, default: 1 },
    topic: { type: String, trim: true },
    explanation: { type: String, maxlength: 2000 },
    order: { type: Number, default: 0 },
  },
  { timestamps: true }
);
questionSchema.index({ exam: 1, order: 1 });
export const Question = mongoose.model('Question', questionSchema);

// An attempt stores the answers AND the result (no separate duplicated Result collection).
const answerSchema = new Schema(
  {
    question: { type: Schema.Types.ObjectId, ref: 'Question', required: true },
    selectedOption: Number,
    booleanAnswer: Boolean,
    text: { type: String, maxlength: 8000 },
    savedAt: { type: Date, default: Date.now },
    // grading snapshot
    topic: String,
    maxMarks: Number,
    marksAwarded: { type: Number, default: 0 },
    isCorrect: Boolean,
    needsReview: { type: Boolean, default: false },
    feedback: String,
  },
  { _id: false }
);

const attemptSchema = new Schema(
  {
    exam: { type: Schema.Types.ObjectId, ref: 'Exam', required: true },
    student: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    attemptNumber: { type: Number, default: 1 },
    status: { type: String, enum: ['in_progress', 'submitted', 'graded', 'expired'], default: 'in_progress' },
    startedAt: { type: Date, default: Date.now },
    deadline: { type: Date, required: true }, // server-computed; the client timer is only a display
    submittedAt: Date,
    questionOrder: [{ type: Schema.Types.ObjectId }],
    answers: [answerSchema],
    score: { type: Number, default: 0 },
    totalMarks: { type: Number, default: 0 },
    percentage: { type: Number, default: 0 },
    passed: Boolean,
    needsReview: { type: Boolean, default: false },
    gradedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    gradedAt: Date,
    // snapshot for analytics even if exam is later edited
    subject: { type: Schema.Types.ObjectId, ref: 'Subject', index: true },
    ip: String,
  },
  { timestamps: true }
);
attemptSchema.index({ exam: 1, student: 1, attemptNumber: 1 }, { unique: true });
attemptSchema.index({ student: 1, submittedAt: -1 });
export const ExamAttempt = mongoose.model('ExamAttempt', attemptSchema);

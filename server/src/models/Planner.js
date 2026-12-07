import mongoose from 'mongoose';
const { Schema } = mongoose;

const planSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 150 },
    type: { type: String, enum: ['daily', 'weekly', 'monthly'], default: 'weekly' },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    subjects: [{ type: Schema.Types.ObjectId, ref: 'Subject' }],
    goals: [{ type: String, trim: true, maxlength: 300 }],
  },
  { timestamps: true }
);
export const StudyPlan = mongoose.model('StudyPlan', planSchema);

const taskSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    plan: { type: Schema.Types.ObjectId, ref: 'StudyPlan', index: true },
    subject: { type: Schema.Types.ObjectId, ref: 'Subject' },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, maxlength: 1000 },
    dueDate: { type: Date, required: true },
    durationMinutes: { type: Number, min: 5, max: 720 },
    priority: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
    status: { type: String, enum: ['pending', 'completed'], default: 'pending' },
    completedAt: Date,
    remind: { type: Boolean, default: true },
  },
  { timestamps: true }
);
taskSchema.index({ user: 1, dueDate: 1 });
taskSchema.index({ user: 1, status: 1 });
export const StudyTask = mongoose.model('StudyTask', taskSchema);

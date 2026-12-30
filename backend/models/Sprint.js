const mongoose = require('mongoose');
const { Schema } = mongoose;

// All changes to a sprint share one revision, including task claims and QA allocation.
const sprintSchema = new Schema(
  {
    facilitatorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    projectId: { type: Schema.Types.ObjectId, required: true, index: true },
    organizationId: { type: Schema.Types.ObjectId, required: true },
    name: String,
    goal: String,
    weeks: Number,
    open: { type: Boolean, default: true },
    phase: {
      type: String,
      enum: ['Planning', 'Active', 'Closing', 'Completed'],
      default: 'Planning',
    },
    startedAt: Date,
    endsAt: Date,
    closedAt: Date,
    interval: Number,
    notified: { type: Number, default: 0 },
    members: [Schema.Types.Mixed],
    stories: [Schema.Types.Mixed],
    tasks: [Schema.Types.Mixed],
    answers: [Schema.Types.Mixed],
  },
  { timestamps: true, optimisticConcurrency: true },
);
sprintSchema.index(
  { projectId: 1 },
  { unique: true, partialFilterExpression: { open: true }, name: 'one_open_sprint' },
);
module.exports = mongoose.model('Sprint', sprintSchema);

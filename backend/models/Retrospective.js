const mongoose = require('mongoose');
const { Schema } = mongoose;

// The sprint ID is also the meeting ID. One revision covers notes, votes and phase transitions.
const schema = new Schema(
  {
    _id: Schema.Types.ObjectId,
    projectId: { type: Schema.Types.ObjectId, required: true, index: true },
    organizationId: { type: Schema.Types.ObjectId, required: true },
    project: String,
    sprint: String,
    summary: Schema.Types.Mixed,
    people: [Schema.Types.Mixed],
    phase: {
      type: String,
      default: 'Pending',
      enum: ['Pending', 'Feedback', 'Voting', 'Discussion', 'Actions', 'Completed'],
    },
    scheduledAt: Date,
    startedAt: Date,
    endedAt: Date,
    deadline: Date,
    durations: { type: [Number], default: () => [300, 180, 900, 300] },
    attendees: [String],
    finished: [String],
    topic: String,
    notes: [Schema.Types.Mixed],
    messages: [Schema.Types.Mixed],
    actions: [Schema.Types.Mixed],
  },
  { timestamps: true, optimisticConcurrency: true },
);
schema.index({ 'people.id': 1, organizationId: 1 });
module.exports = mongoose.model('Retrospective', schema);

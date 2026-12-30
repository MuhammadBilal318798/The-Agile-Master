const mongoose = require('mongoose');

const projectSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },
    key: {
      type: String,
      required: true,
      trim: true,
      uppercase: true
    },
    description: {
      type: String,
      trim: true,
      default: ''
    },
    status: {
      type: String,
      enum: ['Planning', 'Active', 'On Hold', 'Completed'],
      default: 'Planning'
    },
    finishedAt: { type: Date, default: null },
    history: { type: mongoose.Schema.Types.Mixed, select: false },
    acknowledgedBy: { type: [String], select: false, default: [] },
    startDate: {
      type: Date,
      default: null
    },
    targetEndDate: {
      type: Date,
      default: null
    },
    sprintDurationWeeks: {
      type: Number,
      min: 1,
      max: 4,
      default: 2
    },
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true
    },
    productOwnerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    scrumMasterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    developers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      }
    ]
  },
  { timestamps: true }
);

// Ensure project key is unique within an organization
projectSchema.index({ organizationId: 1, key: 1 }, { unique: true });

module.exports = mongoose.model('Project', projectSchema);

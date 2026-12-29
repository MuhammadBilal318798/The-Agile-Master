const mongoose = require('mongoose');

const backlogItemSchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
      index: true
    },
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    storyNumber: {
      type: Number,
      required: true
    },
    storyKey: {
      type: String,
      required: true,
      trim: true,
      uppercase: true
    },
    type: {
      type: String,
      enum: ['User Story', 'Bug', 'Technical Task', 'Spike'],
      default: 'User Story'
    },
    title: {
      type: String,
      required: true,
      trim: true
    },
    description: {
      type: String,
      trim: true,
      default: ''
    },
    acceptanceCriteria: {
      type: [String],
      default: []
    },
    priority: {
      type: String,
      enum: ['High', 'Medium', 'Low'],
      default: 'Medium'
    },
    storyPoints: {
      type: Number,
      enum: [1, 2, 3, 5, 8, 13, 21],
      default: null
    },
    status: {
      type: String,
      enum: ['Backlog', 'Ready', 'In Sprint', 'Done'],
      default: 'Backlog'
    },
    tags: {
      type: [String],
      default: []
    },
    order: {
      type: Number,
      default: 0
    }
  },
  { timestamps: true }
);

backlogItemSchema.index({ projectId: 1, storyNumber: 1 }, { unique: true });
backlogItemSchema.index({ projectId: 1, order: 1 });

module.exports = mongoose.model('BacklogItem', backlogItemSchema);

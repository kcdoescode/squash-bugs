const mongoose = require('mongoose');

const bugSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Please add a bug title']
  },
  description: {
    type: String,
    required: [true, 'Please add a description']
  },
  status: {
    type: String,
    enum: ['To Do', 'In Progress', 'Squashed'],
    default: 'To Do'
  },
  priority: {
    type: String,
    enum: ['Low', 'Medium', 'High', 'Critical'],
    default: 'Medium'
  },
  imageUrl: {
    type: String,
    default: ''
  },
  tags: [{
    type: String
  }],
  comments: [{
    text: { type: String, required: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: false, default: null },
    authorName: { type: String, default: '' },
    createdAt: { type: Date, default: Date.now }
  }],
  organizationId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Organization',
    required: true
  },
  projectId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Project',
    default: null
  },
  source: {
    type: String,
    enum: ['Manual', 'Auto-Captured'],
    default: 'Manual'
  },
  pageUrl: {
    type: String,
    default: '',
    trim: true
  },
  fingerprint: {
    type: String,
    default: '',
    index: true
  },
  occurrences: {
    type: Number,
    default: 1
  },
  lastSeenAt: {
    type: Date,
    default: Date.now
  },
  isRegression: {
    type: Boolean,
    default: false
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: false,
    default: null
  },
  assignedTo: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  }
}, {
  timestamps: true // Automatically creates 'createdAt' and 'updatedAt' fields
});

module.exports = mongoose.model('Bug', bugSchema);
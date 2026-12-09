const crypto = require('crypto');
const mongoose = require('mongoose');

const projectSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Please add a project name'],
      trim: true,
    },
    key: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },
    liveUrl: {
      type: String,
      default: '',
      trim: true,
    },
    repoUrl: {
      type: String,
      default: '',
      trim: true,
    },
    apiKey: {
      type: String,
      required: true,
      unique: true,
      default: () => `sb_live_${crypto.randomBytes(16).toString('hex')}`,
    },
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Project', projectSchema);

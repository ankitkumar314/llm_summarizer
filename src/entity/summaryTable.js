// jobModel.js
const mongoose = require('mongoose');

const jobSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true, index: true },
  status: { type: String, required: true, enum: ['queued', 'processing', 'completed', 'failed'] },
  url: { type: String },
  text: { type: String },
  headers: { type: Object },
  summary: { type: String },
  error: { type: String },
  created_at: { type: Date, default: Date.now },
  completed_at: { type: Date },
  failed_at: { type: Date },
  cachedKey: { type: String },
}, {
  timestamps: true,
});

module.exports = mongoose.model('Job', jobSchema, 'summaryData');
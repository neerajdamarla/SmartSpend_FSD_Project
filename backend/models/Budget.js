const mongoose = require('mongoose');

const budgetSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  category: {
    type: String,
    required: true
  },
  limitAmount: {
    type: Number,
    required: true,
    min: [1, 'Budget must be at least 1']
  },
  month: {
    type: String, // Format: "2024-03"
    required: true
  },
  alertThreshold: {
    type: Number,
    default: 80, // Alert at 80% usage
    min: 1,
    max: 100
  }
}, {
  timestamps: true
});

budgetSchema.index({ user: 1, month: 1, category: 1 }, { unique: true });

module.exports = mongoose.model('Budget', budgetSchema);

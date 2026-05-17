const mongoose = require('mongoose');

const transactionSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  type: {
    type: String,
    enum: ['income', 'expense'],
    required: true
  },
  amount: {
    type: Number,
    required: [true, 'Amount is required'],
    min: [0.01, 'Amount must be greater than 0']
  },
  description: {
    type: String,
    required: [true, 'Description is required'],
    trim: true,
    maxlength: [500, 'Description too long']
  },
  category: {
    type: String,
    required: true,
    enum: [
      'Food & Dining', 'Groceries', 'Shopping', 'Transport',
      'Entertainment', 'Healthcare', 'Education', 'Utilities',
      'Rent & Housing', 'Travel', 'Personal Care', 'Investments',
      'Salary', 'Freelance', 'Business', 'Gifts', 'Subscriptions',
      'Insurance', 'EMI & Loans', 'Other'
    ]
  },
  categoryConfidence: {
    type: Number,
    min: 0,
    max: 1,
    default: 1
  },
  aiCategorized: {
    type: Boolean,
    default: false
  },
  date: {
    type: Date,
    required: true,
    default: Date.now
  },
  paymentMethod: {
    type: String,
    enum: ['Cash', 'UPI', 'Credit Card', 'Debit Card', 'Net Banking', 'Cheque', 'Other'],
    default: 'Other'
  },
  tags: [String],
  notes: String,
  isRecurring: {
    type: Boolean,
    default: false
  },
  recurringPeriod: {
    type: String,
    enum: ['daily', 'weekly', 'monthly', 'yearly', null],
    default: null
  },
  // For bank statement imports
  importSource: {
    type: String,
    enum: ['manual', 'pdf', 'excel', 'csv'],
    default: 'manual'
  },
  rawText: String, // Original text from bank statement
}, {
  timestamps: true
});

// Index for efficient queries
transactionSchema.index({ user: 1, date: -1 });
transactionSchema.index({ user: 1, category: 1 });
transactionSchema.index({ user: 1, type: 1 });

module.exports = mongoose.model('Transaction', transactionSchema);

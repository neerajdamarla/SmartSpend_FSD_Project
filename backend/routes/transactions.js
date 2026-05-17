const express = require('express');
const router = express.Router();
const { body, validationResult, query } = require('express-validator');
const Transaction = require('../models/Transaction');
const { protect } = require('../middleware/auth');
const { categorizeTransaction } = require('../services/geminiService');

// GET /api/transactions - List with filters
router.get('/', protect, async (req, res) => {
  try {
    const { type, category, startDate, endDate, page = 1, limit = 50, search } = req.query;

    const filter = { user: req.user._id };

    if (type) filter.type = type;
    if (category) filter.category = category;
    if (search) filter.description = { $regex: search, $options: 'i' };
    if (startDate || endDate) {
      filter.date = {};
      if (startDate) filter.date.$gte = new Date(startDate);
      if (endDate) filter.date.$lte = new Date(endDate);
    }

    const total = await Transaction.countDocuments(filter);
    const transactions = await Transaction.find(filter)
      .sort({ date: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit));

    res.json({
      transactions,
      pagination: {
        total,
        page: parseInt(page),
        pages: Math.ceil(total / limit),
        limit: parseInt(limit)
      }
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch transactions', error: error.message });
  }
});

// GET /api/transactions/summary - Dashboard summary
router.get('/summary', protect, async (req, res) => {
  try {
    const { month } = req.query;
    const now = month ? new Date(month + '-01') : new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

    const [summary] = await Transaction.aggregate([
      {
        $match: {
          user: req.user._id,
          date: { $gte: startOfMonth, $lte: endOfMonth }
        }
      },
      {
        $group: {
          _id: null,
          totalIncome: { $sum: { $cond: [{ $eq: ['$type', 'income'] }, '$amount', 0] } },
          totalExpense: { $sum: { $cond: [{ $eq: ['$type', 'expense'] }, '$amount', 0] } },
          transactionCount: { $sum: 1 }
        }
      }
    ]);

    // Category breakdown
    const categoryBreakdown = await Transaction.aggregate([
      {
        $match: {
          user: req.user._id,
          type: 'expense',
          date: { $gte: startOfMonth, $lte: endOfMonth }
        }
      },
      {
        $group: {
          _id: '$category',
          total: { $sum: '$amount' },
          count: { $sum: 1 }
        }
      },
      { $sort: { total: -1 } }
    ]);

    // Monthly trend (last 6 months)
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5);
    sixMonthsAgo.setDate(1);

    const monthlyTrend = await Transaction.aggregate([
      {
        $match: {
          user: req.user._id,
          date: { $gte: sixMonthsAgo }
        }
      },
      {
        $group: {
          _id: {
            year: { $year: '$date' },
            month: { $month: '$date' },
            type: '$type'
          },
          total: { $sum: '$amount' }
        }
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } }
    ]);

    res.json({
      summary: summary || { totalIncome: 0, totalExpense: 0, transactionCount: 0 },
      categoryBreakdown,
      monthlyTrend
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch summary', error: error.message });
  }
});

// POST /api/transactions - Create transaction
router.post('/', protect, [
  body('amount').isFloat({ min: 0.01 }).withMessage('Amount must be positive'),
  body('description').trim().notEmpty().withMessage('Description required'),
  body('type').isIn(['income', 'expense']).withMessage('Type must be income or expense'),
  body('date').optional().isISO8601().withMessage('Invalid date format')
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ message: errors.array()[0].msg });
  }

  try {
    const { amount, description, type, date, paymentMethod, tags, notes, category: manualCategory } = req.body;

    let categoryData = {
      category: manualCategory || 'Other',
      confidence: 1,
      isRecurring: false,
      recurringPeriod: null,
      aiCategorized: false
    };

    // AI categorize if no manual category provided
    if (!manualCategory) {
      const aiResult = await categorizeTransaction(description, amount, type);
      categoryData = {
        category: aiResult.category,
        confidence: aiResult.confidence,
        isRecurring: aiResult.isRecurring,
        recurringPeriod: aiResult.recurringPeriod,
        aiCategorized: true
      };
    }

    const transaction = await Transaction.create({
      user: req.user._id,
      amount,
      description,
      type,
      date: date ? new Date(date) : new Date(),
      paymentMethod: paymentMethod || 'Other',
      tags: tags || [],
      notes,
      ...categoryData,
      importSource: 'manual'
    });

    res.status(201).json({ message: 'Transaction added', transaction });
  } catch (error) {
    res.status(500).json({ message: 'Failed to create transaction', error: error.message });
  }
});

// PUT /api/transactions/:id - Update transaction
router.put('/:id', protect, async (req, res) => {
  try {
    const transaction = await Transaction.findOne({ _id: req.params.id, user: req.user._id });
    if (!transaction) {
      return res.status(404).json({ message: 'Transaction not found' });
    }

    const updated = await Transaction.findByIdAndUpdate(
      req.params.id,
      { ...req.body },
      { new: true, runValidators: true }
    );

    res.json({ message: 'Transaction updated', transaction: updated });
  } catch (error) {
    res.status(500).json({ message: 'Failed to update transaction', error: error.message });
  }
});

// DELETE /api/transactions/:id
router.delete('/:id', protect, async (req, res) => {
  try {
    const transaction = await Transaction.findOneAndDelete({
      _id: req.params.id,
      user: req.user._id
    });

    if (!transaction) {
      return res.status(404).json({ message: 'Transaction not found' });
    }

    res.json({ message: 'Transaction deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Failed to delete transaction', error: error.message });
  }
});

// DELETE /api/transactions/bulk - Delete multiple
router.delete('/bulk/delete', protect, async (req, res) => {
  try {
    const { ids } = req.body;
    const result = await Transaction.deleteMany({
      _id: { $in: ids },
      user: req.user._id
    });
    res.json({ message: `Deleted ${result.deletedCount} transactions` });
  } catch (error) {
    res.status(500).json({ message: 'Bulk delete failed', error: error.message });
  }
});

module.exports = router;

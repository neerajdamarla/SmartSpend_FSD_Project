const express = require('express');
const router = express.Router();
const Budget = require('../models/Budget');
const Transaction = require('../models/Transaction');
const { protect } = require('../middleware/auth');

// GET /api/budgets
router.get('/', protect, async (req, res) => {
  try {
    const { month } = req.query;
    const currentMonth = month || new Date().toISOString().slice(0, 7);

    const budgets = await Budget.find({ user: req.user._id, month: currentMonth });

    // Get actual spending per category this month
    const startOfMonth = new Date(currentMonth + '-01');
    const endOfMonth = new Date(startOfMonth.getFullYear(), startOfMonth.getMonth() + 1, 0, 23, 59, 59);

    const spending = await Transaction.aggregate([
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
          spent: { $sum: '$amount' }
        }
      }
    ]);

    const spendingMap = {};
    spending.forEach(s => { spendingMap[s._id] = s.spent; });

    const budgetsWithSpending = budgets.map(b => ({
      ...b.toObject(),
      spent: spendingMap[b.category] || 0,
      percentage: Math.round(((spendingMap[b.category] || 0) / b.limitAmount) * 100)
    }));

    res.json({ budgets: budgetsWithSpending, month: currentMonth });
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch budgets', error: error.message });
  }
});

// POST /api/budgets
router.post('/', protect, async (req, res) => {
  try {
    const { category, limitAmount, month, alertThreshold } = req.body;
    const targetMonth = month || new Date().toISOString().slice(0, 7);

    const budget = await Budget.findOneAndUpdate(
      { user: req.user._id, category, month: targetMonth },
      { limitAmount, alertThreshold: alertThreshold || 80 },
      { upsert: true, new: true }
    );

    res.status(201).json({ message: 'Budget saved', budget });
  } catch (error) {
    res.status(500).json({ message: 'Failed to save budget', error: error.message });
  }
});

// DELETE /api/budgets/:id
router.delete('/:id', protect, async (req, res) => {
  try {
    await Budget.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    res.json({ message: 'Budget deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Failed to delete budget', error: error.message });
  }
});

module.exports = router;

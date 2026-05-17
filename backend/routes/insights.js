const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const Transaction = require('../models/Transaction');
const Budget = require('../models/Budget');
const { generateInsights } = require('../services/geminiService');

// GET /api/insights
router.get('/', protect, async (req, res) => {
  try {
    // Get last 30 days transactions
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const transactions = await Transaction.find({
      user: req.user._id,
      date: { $gte: thirtyDaysAgo }
    }).lean();

    const currentMonth = new Date().toISOString().slice(0, 7);
    const budgets = await Budget.find({ user: req.user._id, month: currentMonth }).lean();

    const insights = await generateInsights(transactions, budgets);

    res.json(insights);
  } catch (error) {
    res.status(500).json({ message: 'Failed to generate insights', error: error.message });
  }
});

module.exports = router;

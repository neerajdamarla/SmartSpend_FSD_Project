const { GoogleGenerativeAI } = require('@google/generative-ai');

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

const getModel = () => genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

const CATEGORIES = [
  'Food & Dining', 'Groceries', 'Shopping', 'Transport',
  'Entertainment', 'Healthcare', 'Education', 'Utilities',
  'Rent & Housing', 'Travel', 'Personal Care', 'Investments',
  'Salary', 'Freelance', 'Business', 'Gifts', 'Subscriptions',
  'Insurance', 'EMI & Loans', 'Other'
];

/**
 * Helper: call Gemini and return the text response
 */
async function callGemini(prompt) {
  const model = getModel();
  const result = await model.generateContent(prompt);
  return result.response.text().trim();
}

/**
 * Categorize a single transaction using Gemini
 */
async function categorizeTransaction(description, amount, type) {
  try {
    const prompt = `Categorize this financial transaction into exactly one of these categories:
${CATEGORIES.join(', ')}

Transaction:
- Description: "${description}"
- Amount: ${amount}
- Type: ${type}

Respond with ONLY a valid JSON object, no markdown, no extra text:
{"category": "Category Name", "confidence": 0.95, "isRecurring": false, "recurringPeriod": null}

Rules:
- confidence is a number between 0 and 1
- recurringPeriod must be one of: "daily", "weekly", "monthly", "yearly", or null
- category must exactly match one from the list above`;

    const text = await callGemini(prompt);
    const clean = text.replace(/```json|```/g, '').trim();
    const result = JSON.parse(clean);

    if (!CATEGORIES.includes(result.category)) result.category = 'Other';
    return result;
  } catch (error) {
    console.error('Gemini categorization error:', error.message);
    return { category: 'Other', confidence: 0.5, isRecurring: false, recurringPeriod: null };
  }
}

/**
 * Categorize multiple transactions in batch (efficient single API call)
 */
async function categorizeBatch(transactions) {
  try {
    const transactionList = transactions
      .map((t, i) => `${i + 1}. Description: "${t.description}", Amount: ${t.amount}, Type: ${t.type || 'expense'}`)
      .join('\n');

    const prompt = `Categorize each of these financial transactions into one of these categories:
${CATEGORIES.join(', ')}

Transactions:
${transactionList}

Respond with ONLY a valid JSON array, no markdown, no extra text:
[
  {"index": 1, "category": "Category Name", "confidence": 0.95, "isRecurring": false, "recurringPeriod": null},
  {"index": 2, "category": "Category Name", "confidence": 0.90, "isRecurring": true, "recurringPeriod": "monthly"}
]

Rules:
- One object per transaction, index matches the transaction number above
- confidence is 0 to 1
- recurringPeriod must be one of: "daily", "weekly", "monthly", "yearly", or null
- category must exactly match one from the list`;

    const text = await callGemini(prompt);
    const clean = text.replace(/```json|```/g, '').trim();
    const jsonMatch = clean.match(/\[[\s\S]*\]/);
    if (!jsonMatch) throw new Error('No JSON array in response');

    const results = JSON.parse(jsonMatch[0]);
    return results.map(r => ({
      ...r,
      category: CATEGORIES.includes(r.category) ? r.category : 'Other'
    }));
  } catch (error) {
    console.error('Gemini batch categorization error:', error.message);
    return transactions.map((_, i) => ({
      index: i + 1,
      category: 'Other',
      confidence: 0.5,
      isRecurring: false,
      recurringPeriod: null
    }));
  }
}

/**
 * Parse bank statement text and extract structured transactions using Gemini
 */
async function parseBankStatement(rawText, bankName = 'unknown') {
  try {
    // Truncate to avoid token limits; 8000 chars covers most statements
    const truncated = rawText.substring(0, 8000);

    const prompt = `You are an expert bank statement parser for Indian banks.

Bank: ${bankName}

Statement text:
"""
${truncated}
"""

Extract ALL transactions from this statement. Respond with ONLY a valid JSON array, no markdown, no extra text:
[
  {
    "date": "YYYY-MM-DD",
    "description": "cleaned merchant/transaction name",
    "amount": 1234.56,
    "type": "expense",
    "paymentMethod": "UPI"
  }
]

Rules:
- type: "income" for credits/deposits, "expense" for debits/withdrawals
- amount: always a positive number
- date: YYYY-MM-DD format; if only day/month given, assume current year
- paymentMethod: infer from context — one of: UPI, Credit Card, Debit Card, Net Banking, Cash, Cheque, Other
- description: clean up raw bank codes, keep merchant name readable
- SKIP: opening balance, closing balance, total rows, header rows
- If a transaction is unclear, skip it rather than guess wrong
- Return empty array [] if no transactions found`;

    const text = await callGemini(prompt);
    const clean = text.replace(/```json|```/g, '').trim();
    const jsonMatch = clean.match(/\[[\s\S]*\]/);
    if (!jsonMatch) throw new Error('No transactions JSON found');

    const transactions = JSON.parse(jsonMatch[0]);
    return transactions.filter(t =>
      t.date && t.description && t.amount > 0 && ['income', 'expense'].includes(t.type)
    );
  } catch (error) {
    console.error('Gemini statement parsing error:', error.message);
    throw new Error('Failed to parse bank statement: ' + error.message);
  }
}

/**
 * Generate AI-powered financial insights using Gemini
 */
async function generateInsights(transactions, budgets) {
  try {
    const totalIncome = transactions
      .filter(t => t.type === 'income')
      .reduce((s, t) => s + t.amount, 0);
    const totalExpense = transactions
      .filter(t => t.type === 'expense')
      .reduce((s, t) => s + t.amount, 0);

    const categoryBreakdown = {};
    transactions
      .filter(t => t.type === 'expense')
      .forEach(t => {
        categoryBreakdown[t.category] = (categoryBreakdown[t.category] || 0) + t.amount;
      });

    const topCategories = Object.entries(categoryBreakdown)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 5)
      .map(([cat, amt]) => `${cat}: ₹${amt.toFixed(2)}`);

    const budgetAlerts = budgets
      .filter(b => b.percentage >= 80)
      .map(b => `${b.category}: ${b.percentage}% of ₹${b.limitAmount} used`);

    const prompt = `You are a personal finance advisor. Analyze this user's financial data and provide personalized insights.

Financial Summary (last 30 days):
- Total Income: ₹${totalIncome.toFixed(2)}
- Total Expenses: ₹${totalExpense.toFixed(2)}
- Net Savings: ₹${(totalIncome - totalExpense).toFixed(2)}
- Savings Rate: ${totalIncome > 0 ? ((totalIncome - totalExpense) / totalIncome * 100).toFixed(1) : 0}%
- Transaction count: ${transactions.length}

Top Spending Categories:
${topCategories.join('\n') || 'No expense data'}

Budget Alerts (>80% used):
${budgetAlerts.join('\n') || 'None'}

Respond with ONLY a valid JSON object, no markdown, no extra text:
{
  "summary": "One concise sentence about their financial health",
  "savingsScore": 72,
  "insights": [
    {
      "type": "warning",
      "title": "Short title",
      "message": "2-3 sentence actionable advice specific to their data",
      "icon": "⚠️"
    },
    {
      "type": "tip",
      "title": "Short title",
      "message": "2-3 sentence actionable advice",
      "icon": "💡"
    },
    {
      "type": "positive",
      "title": "Short title",
      "message": "2-3 sentence positive reinforcement",
      "icon": "✅"
    }
  ],
  "prediction": {
    "nextMonthExpense": 15000,
    "runway": 45
  }
}

Rules:
- savingsScore: 0-100 (0=terrible, 100=excellent savings)
- type: one of "warning", "tip", "positive", "prediction"
- runway: how many days current savings can sustain expenses at current rate
- nextMonthExpense: predicted next month expense in INR based on current trend
- Generate 3 insights, make them specific to the actual numbers above, not generic`;

    const text = await callGemini(prompt);
    const clean = text.replace(/```json|```/g, '').trim();
    const jsonMatch = clean.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error('No insights JSON found');

    return JSON.parse(jsonMatch[0]);
  } catch (error) {
    console.error('Gemini insights error:', error.message);
    return {
      summary: 'Unable to generate insights at this time.',
      savingsScore: 50,
      insights: [],
      prediction: { nextMonthExpense: 0, runway: 0 }
    };
  }
}

module.exports = { categorizeTransaction, categorizeBatch, parseBankStatement, generateInsights };

const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { protect } = require('../middleware/auth');
const { parseBankStatement, categorizeBatch } = require('../services/geminiService');
const Transaction = require('../models/Transaction');

// Configure multer
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, '../uploads');
    if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    cb(null, `${Date.now()}-${file.originalname}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (req, file, cb) => {
    const allowed = ['.pdf', '.xlsx', '.xls', '.csv'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF, Excel and CSV files are allowed'));
    }
  }
});

// POST /api/upload/statement
router.post('/statement', protect, upload.single('file'), async (req, res) => {
  const filePath = req.file?.path;

  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No file uploaded' });
    }

    const ext = path.extname(req.file.originalname).toLowerCase();
    const bankName = req.body.bankName || 'unknown';
    let rawText = '';
    let importSource = 'pdf';

    if (ext === '.pdf') {
      // Parse PDF
      const pdfParse = require('pdf-parse');
      const pdfBuffer = fs.readFileSync(filePath);
      const pdfData = await pdfParse(pdfBuffer);
      rawText = pdfData.text;
      importSource = 'pdf';
    } else if (ext === '.csv') {
      // Parse CSV
      rawText = fs.readFileSync(filePath, 'utf-8');
      importSource = 'csv';
    } else if (ext === '.xlsx' || ext === '.xls') {
      // Parse Excel
      const XLSX = require('xlsx');
      const workbook = XLSX.readFile(filePath);
      const sheetName = workbook.SheetNames[0];
      const sheet = workbook.Sheets[sheetName];
      rawText = XLSX.utils.sheet_to_csv(sheet);
      importSource = 'excel';
    }

    if (!rawText.trim()) {
      return res.status(400).json({ message: 'Could not extract text from file' });
    }

    // Parse transactions using gemini
    console.log(`Parsing ${importSource} statement from ${bankName}...`);
    const parsedTransactions = await parseBankStatement(rawText, bankName);

    if (!parsedTransactions.length) {
      return res.status(400).json({ message: 'No transactions found in file. Please check the file format.' });
    }

    // Categorize all transactions in batch
    console.log(`Categorizing ${parsedTransactions.length} transactions...`);
    const categories = await categorizeBatch(parsedTransactions);

    // Build transaction objects
    const toInsert = parsedTransactions.map((t, i) => {
      const cat = categories.find(c => c.index === i + 1) || { category: 'Other', confidence: 0.5, isRecurring: false, recurringPeriod: null };
      return {
        user: req.user._id,
        amount: Math.abs(t.amount),
        description: t.description,
        type: t.type,
        date: new Date(t.date),
        paymentMethod: t.paymentMethod || 'Other',
        category: cat.category,
        categoryConfidence: cat.confidence,
        isRecurring: cat.isRecurring,
        recurringPeriod: cat.recurringPeriod,
        aiCategorized: true,
        importSource,
        rawText: t.description
      };
    });

    // Insert all
    const inserted = await Transaction.insertMany(toInsert);

    // Cleanup uploaded file
    fs.unlinkSync(filePath);

    res.json({
      message: `Successfully imported ${inserted.length} transactions`,
      count: inserted.length,
      transactions: inserted
    });
  } catch (error) {
    // Cleanup on error
    if (filePath && fs.existsSync(filePath)) fs.unlinkSync(filePath);
    console.error('Upload error:', error);
    res.status(500).json({ message: 'Failed to process file', error: error.message });
  }
});

// POST /api/upload/preview - Preview without saving
router.post('/preview', protect, upload.single('file'), async (req, res) => {
  const filePath = req.file?.path;
  try {
    if (!req.file) return res.status(400).json({ message: 'No file uploaded' });

    const ext = path.extname(req.file.originalname).toLowerCase();
    let rawText = '';

    if (ext === '.pdf') {
      const pdfParse = require('pdf-parse');
      const pdfBuffer = fs.readFileSync(filePath);
      const pdfData = await pdfParse(pdfBuffer);
      rawText = pdfData.text;
    } else {
      rawText = fs.readFileSync(filePath, 'utf-8');
    }

    const bankName = req.body.bankName || 'unknown';
    const parsedTransactions = await parseBankStatement(rawText, bankName);

    if (filePath && fs.existsSync(filePath)) fs.unlinkSync(filePath);

    res.json({
      preview: parsedTransactions.slice(0, 10),
      totalFound: parsedTransactions.length,
      message: `Found ${parsedTransactions.length} transactions`
    });
  } catch (error) {
    if (filePath && fs.existsSync(filePath)) fs.unlinkSync(filePath);
    res.status(500).json({ message: 'Preview failed', error: error.message });
  }
});

module.exports = router;

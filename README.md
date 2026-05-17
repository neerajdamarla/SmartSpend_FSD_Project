# SmartSpend — AI-Driven Expense Tracker
### Powered by Gemini AI + MERN Stack

---

## 🚀 Quick Setup (3 steps)

### Step 1 — Prerequisites
Make sure you have installed:
- **Node.js** v18+ → https://nodejs.org
- **MongoDB** (local) → https://www.mongodb.com/try/download/community
  - OR use **MongoDB Atlas** (free cloud) → https://www.mongodb.com/atlas
- A **Gemini API Key** → https://aistudio.google.com/app/apikey (free tier available)

---

### Step 2 — Backend Setup

```bash
cd backend
npm install

# Copy and fill in your env file
cp .env.example .env
```

Edit `backend/.env`:
```
PORT=5000
MONGODB_URI=mongodb://localhost:27017/smartspend
JWT_SECRET=any_long_random_string_here
GEMINI_API_KEY=your_gemini_api_key_here
```

Start the backend:
```bash
npm run dev
```
You should see: `✅ Connected to MongoDB` and `🚀 SmartSpend server running on port 5000`

---

### Step 3 — Frontend Setup

Open a **new terminal**:

```bash
cd frontend
npm install
npm start
```

The app opens at **http://localhost:3000**

---

## 📁 Project Structure

```
smartspend/
├── backend/
│   ├── models/          # Mongoose schemas (User, Transaction, Budget)
│   ├── routes/          # Express API routes
│   ├── services/
│   │   └── geminiService.js   ← All AI logic (categorization, parsing, insights)
│   ├── middleware/      # JWT auth middleware
│   ├── server.js        # Entry point
│   └── .env.example     # Copy to .env and fill in
│
└── frontend/
    └── src/
        ├── pages/       # Dashboard, Transactions, Upload, Budget, Insights
        ├── components/  # Layout, Sidebar
        ├── services/    # API axios client
        └── context/     # AuthContext (login state)
```

---

## ✨ Features

| Feature | How it works |
|---|---|
| **Manual transaction entry** | Add income/expense; Gemini auto-categorizes if you don't pick a category |
| **Bank statement import** | Upload PDF/Excel/CSV → Gemini extracts all transactions and categorizes them |
| **Financial dashboard** | Bar charts (income vs expense), donut chart (category breakdown), recent transactions |
| **Budget manager** | Set monthly limits per category, track progress with visual bars |
| **AI Insights** | Gemini analyses last 30 days and gives a health score + actionable tips |

---

## 🔑 Gemini API Key (Free)

1. Go to https://aistudio.google.com/app/apikey
2. Sign in with Google
3. Click **Create API key**
4. Copy it into `backend/.env` as `GEMINI_API_KEY=...`

The free tier gives you 15 requests/minute and 1 million tokens/day — more than enough for personal use.

---

## 🛠️ Supported Bank Statement Formats

| Bank | PDF | Excel | CSV |
|---|---|---|---|
| SBI | ✅ | ✅ | ✅ |
| HDFC | ✅ | ✅ | ✅ |
| ICICI | ✅ | ✅ | ✅ |
| Axis Bank | ✅ | ✅ | ✅ |
| Kotak | ✅ | ✅ | ✅ |
| Others | ✅* | ✅ | ✅ |

*Gemini parses most statement formats automatically. Select your bank in the upload form for best results.

---

## 🔧 Common Issues

**MongoDB not connecting**
- Make sure MongoDB is running: `sudo systemctl start mongod` (Linux) or start MongoDB Compass (Windows/Mac)
- Or use Atlas: set `MONGODB_URI=mongodb+srv://...` from your Atlas cluster

**Gemini API errors**
- Check your API key is correct in `.env`
- The free tier has rate limits — if you import a very large statement, wait a moment and retry

**Port conflicts**
- Backend default: 5000. Change `PORT=` in `.env`
- Frontend default: 3000. Set `PORT=3001` before `npm start` if needed

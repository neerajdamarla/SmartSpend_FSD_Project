import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { transactionAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  Chart as ChartJS, CategoryScale, LinearScale, BarElement, ArcElement,
  PointElement, LineElement, Title, Tooltip, Legend, Filler
} from 'chart.js';
import { Bar, Doughnut, Line } from 'react-chartjs-2';
import toast from 'react-hot-toast';
import './DashboardPage.css';

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, PointElement, LineElement, Title, Tooltip, Legend, Filler);

const CATEGORY_COLORS = [
  '#00e5a0','#4d9fff','#a78bfa','#fbbf24','#ff4d6a',
  '#34d399','#60a5fa','#f472b6','#fb923c','#a3e635'
];

const MONTH_NAMES = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

export default function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [recentTx, setRecentTx] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDashboard();
  }, []);

  const loadDashboard = async () => {
    try {
      const [summaryRes, txRes] = await Promise.all([
        transactionAPI.getSummary(),
        transactionAPI.getAll({ limit: 8 })
      ]);
      setData(summaryRes.data);
      setRecentTx(txRes.data.transactions);
    } catch (err) {
      toast.error('Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div className="loading-center"><div className="spinner" /></div>;

  const { summary, categoryBreakdown, monthlyTrend } = data || {};
  const netSavings = (summary?.totalIncome || 0) - (summary?.totalExpense || 0);
  const savingsRate = summary?.totalIncome > 0
    ? ((netSavings / summary.totalIncome) * 100).toFixed(1)
    : 0;

  // Process monthly trend for chart
  const trendMap = {};
  (monthlyTrend || []).forEach(item => {
    const key = `${item._id.year}-${String(item._id.month).padStart(2,'0')}`;
    if (!trendMap[key]) trendMap[key] = { income: 0, expense: 0 };
    trendMap[key][item._id.type] = item.total;
  });

  const trendLabels = Object.keys(trendMap).sort().slice(-6).map(k => {
    const [y, m] = k.split('-');
    return `${MONTH_NAMES[parseInt(m)-1]} ${y}`;
  });
  const trendKeys = Object.keys(trendMap).sort().slice(-6);

  const barChartData = {
    labels: trendLabels,
    datasets: [
      {
        label: 'Income',
        data: trendKeys.map(k => trendMap[k]?.income || 0),
        backgroundColor: 'rgba(0, 229, 160, 0.7)',
        borderRadius: 6,
      },
      {
        label: 'Expense',
        data: trendKeys.map(k => trendMap[k]?.expense || 0),
        backgroundColor: 'rgba(255, 77, 106, 0.7)',
        borderRadius: 6,
      }
    ]
  };

  const doughnutData = {
    labels: (categoryBreakdown || []).slice(0,8).map(c => c._id),
    datasets: [{
      data: (categoryBreakdown || []).slice(0,8).map(c => c.total),
      backgroundColor: CATEGORY_COLORS,
      borderWidth: 0,
    }]
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        labels: { color: '#8892a4', font: { family: 'DM Sans' } }
      }
    },
    scales: {
      x: { ticks: { color: '#525d6e' }, grid: { color: '#1e2230' } },
      y: { ticks: { color: '#525d6e' }, grid: { color: '#1e2230' } }
    }
  };

  const doughnutOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'right',
        labels: { color: '#8892a4', font: { family: 'DM Sans', size: 12 }, padding: 12, boxWidth: 12 }
      }
    },
    cutout: '65%'
  };

  return (
    <div className="dashboard fade-in">
      <div className="page-header">
        <div>
          <h1>Dashboard</h1>
          <p>Hello, {user?.name?.split(' ')[0]} 👋 Here's your financial overview</p>
        </div>
        <button className="btn btn-primary" onClick={() => navigate('/transactions')}>
          + Add Transaction
        </button>
      </div>

      {/* Summary cards */}
      <div className="summary-grid">
        <div className="summary-card income">
          <div className="summary-label">Total Income</div>
          <div className="summary-amount">₹{(summary?.totalIncome || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}</div>
          <div className="summary-meta">This month</div>
        </div>
        <div className="summary-card expense">
          <div className="summary-label">Total Expenses</div>
          <div className="summary-amount">₹{(summary?.totalExpense || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}</div>
          <div className="summary-meta">This month</div>
        </div>
        <div className={`summary-card ${netSavings >= 0 ? 'savings' : 'expense'}`}>
          <div className="summary-label">Net Savings</div>
          <div className="summary-amount">₹{Math.abs(netSavings).toLocaleString('en-IN', { maximumFractionDigits: 2 })}</div>
          <div className="summary-meta">{savingsRate}% savings rate</div>
        </div>
        <div className="summary-card transactions">
          <div className="summary-label">Transactions</div>
          <div className="summary-amount">{summary?.transactionCount || 0}</div>
          <div className="summary-meta">This month</div>
        </div>
      </div>

      {/* Charts row */}
      <div className="charts-grid">
        <div className="card chart-card">
          <h3 className="chart-title">Income vs Expenses</h3>
          <div className="chart-container">
            <Bar data={barChartData} options={chartOptions} />
          </div>
        </div>

        <div className="card chart-card">
          <h3 className="chart-title">Spending by Category</h3>
          {(categoryBreakdown || []).length > 0 ? (
            <div className="chart-container">
              <Doughnut data={doughnutData} options={doughnutOptions} />
            </div>
          ) : (
            <div className="empty-state" style={{ minHeight: 200 }}>
              <div className="icon">◎</div>
              <p>No expense data yet</p>
            </div>
          )}
        </div>
      </div>

      {/* Recent transactions */}
      <div className="card">
        <div className="section-header">
          <h3>Recent Transactions</h3>
          <button className="btn btn-ghost btn-sm" onClick={() => navigate('/transactions')}>
            View all →
          </button>
        </div>
        {recentTx.length > 0 ? (
          <div className="tx-list">
            {recentTx.map(tx => (
              <div key={tx._id} className="tx-row">
                <div className="tx-category-icon">
                  {getCategoryIcon(tx.category)}
                </div>
                <div className="tx-info">
                  <div className="tx-desc">{tx.description}</div>
                  <div className="tx-meta">
                    <span className="badge badge-sm">{tx.category}</span>
                    <span className="tx-date">{new Date(tx.date).toLocaleDateString('en-IN')}</span>
                    {tx.aiCategorized && <span className="badge badge-ai badge-sm">AI</span>}
                  </div>
                </div>
                <div className={`tx-amount ${tx.type === 'income' ? 'amount-income' : 'amount-expense'}`}>
                  {tx.type === 'income' ? '+' : '-'}₹{tx.amount.toLocaleString('en-IN')}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <div className="icon">↕</div>
            <p>No transactions yet. <button className="link-btn" onClick={() => navigate('/transactions')}>Add one!</button></p>
          </div>
        )}
      </div>
    </div>
  );
}

function getCategoryIcon(category) {
  const icons = {
    'Food & Dining': '🍽️', 'Groceries': '🛒', 'Shopping': '🛍️',
    'Transport': '🚗', 'Entertainment': '🎬', 'Healthcare': '🏥',
    'Education': '📚', 'Utilities': '💡', 'Rent & Housing': '🏠',
    'Travel': '✈️', 'Personal Care': '💅', 'Investments': '📈',
    'Salary': '💼', 'Freelance': '💻', 'Business': '🏢',
    'Gifts': '🎁', 'Subscriptions': '📺', 'Insurance': '🛡️',
    'EMI & Loans': '🏦', 'Other': '💰'
  };
  return icons[category] || '💰';
}

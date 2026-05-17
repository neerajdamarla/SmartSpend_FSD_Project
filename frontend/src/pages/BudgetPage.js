import React, { useState, useEffect } from 'react';
import { budgetAPI } from '../services/api';
import toast from 'react-hot-toast';
import './BudgetPage.css';

const CATEGORIES = [
  'Food & Dining', 'Groceries', 'Shopping', 'Transport', 'Entertainment',
  'Healthcare', 'Education', 'Utilities', 'Rent & Housing', 'Travel',
  'Personal Care', 'Investments', 'Subscriptions', 'Insurance', 'EMI & Loans', 'Other'
];

export default function BudgetPage() {
  const [budgets, setBudgets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ category: '', limitAmount: '', alertThreshold: 80 });
  const [saving, setSaving] = useState(false);
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));

  useEffect(() => { loadBudgets(); }, [month]);

  const loadBudgets = async () => {
    setLoading(true);
    try {
      const res = await budgetAPI.getAll({ month });
      setBudgets(res.data.budgets);
    } catch {
      toast.error('Failed to load budgets');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await budgetAPI.create({ ...form, month });
      toast.success('Budget saved');
      setShowForm(false);
      setForm({ category: '', limitAmount: '', alertThreshold: 80 });
      loadBudgets();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this budget?')) return;
    try {
      await budgetAPI.delete(id);
      toast.success('Budget deleted');
      loadBudgets();
    } catch {
      toast.error('Failed to delete');
    }
  };

  const usedCategories = budgets.map(b => b.category);

  return (
    <div className="budget-page fade-in">
      <div className="page-header">
        <div>
          <h1>Budget Manager</h1>
          <p>Set spending limits and track your progress</p>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <input
            type="month"
            className="input"
            value={month}
            onChange={e => setMonth(e.target.value)}
            style={{ width: 'auto' }}
          />
          <button className="btn btn-primary" onClick={() => setShowForm(true)}>
            + Set Budget
          </button>
        </div>
      </div>

      {loading ? (
        <div className="loading-center"><div className="spinner" /></div>
      ) : budgets.length === 0 ? (
        <div className="card empty-state">
          <div className="icon">◎</div>
          <p>No budgets set for {month}</p>
          <button className="btn btn-primary" style={{ marginTop: 16 }} onClick={() => setShowForm(true)}>
            Set your first budget
          </button>
        </div>
      ) : (
        <div className="budgets-grid">
          {budgets.map(budget => {
            const pct = Math.min(budget.percentage, 100);
            const isAlert = budget.percentage >= budget.alertThreshold;
            const isOver = budget.percentage > 100;
            return (
              <div key={budget._id} className={`budget-card card ${isOver ? 'over' : isAlert ? 'alert' : ''}`}>
                <div className="budget-card-header">
                  <div>
                    <div className="budget-category">{budget.category}</div>
                    <div className="budget-amounts">
                      <span className={isOver ? 'amount-expense' : ''}> ₹{(budget.spent || 0).toLocaleString('en-IN')} </span>
                      <span style={{ color: 'var(--text-muted)' }}>/ ₹{budget.limitAmount.toLocaleString('en-IN')}</span>
                    </div>
                  </div>
                  <button className="btn btn-ghost btn-icon btn-sm" onClick={() => handleDelete(budget._id)}>🗑</button>
                </div>

                <div className="progress-bar-track">
                  <div
                    className={`progress-bar-fill ${isOver ? 'over' : isAlert ? 'alert' : ''}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>

                <div className="budget-footer">
                  <span className={`budget-pct ${isOver ? 'amount-expense' : isAlert ? '' : 'amount-income'}`}>
                    {budget.percentage}% used
                  </span>
                  {isOver ? (
                    <span className="budget-status over">Over budget!</span>
                  ) : isAlert ? (
                    <span className="budget-status alert">Alert threshold reached</span>
                  ) : (
                    <span className="budget-status ok">₹{(budget.limitAmount - (budget.spent || 0)).toLocaleString('en-IN')} remaining</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add budget modal */}
      {showForm && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setShowForm(false)}>
          <div className="modal fade-in">
            <div className="modal-header">
              <h2>Set Budget</h2>
              <button className="btn btn-ghost btn-icon" onClick={() => setShowForm(false)}>✕</button>
            </div>
            <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="input-group">
                <label>Category *</label>
                <select className="input" value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))} required>
                  <option value="">Select category</option>
                  {CATEGORIES.filter(c => !usedCategories.includes(c)).map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                {CATEGORIES.filter(c => !usedCategories.includes(c)).length === 0 && (
                  <div style={{ fontSize: 12, color: 'var(--accent-yellow)', marginTop: 4 }}>
                    All categories already have budgets this month
                  </div>
                )}
              </div>

              <div className="input-group">
                <label>Monthly Limit (₹) *</label>
                <input className="input" type="number" min="1" step="1" placeholder="5000"
                  value={form.limitAmount} onChange={e => setForm(f => ({ ...f, limitAmount: e.target.value }))} required />
              </div>

              <div className="input-group">
                <label>Alert at ({form.alertThreshold}% usage)</label>
                <input className="input" type="range" min="50" max="95" step="5"
                  value={form.alertThreshold} onChange={e => setForm(f => ({ ...f, alertThreshold: parseInt(e.target.value) }))} />
              </div>

              <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-ghost" onClick={() => setShowForm(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : 'Set Budget'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

import React, { useState, useEffect, useCallback } from 'react';
import { transactionAPI } from '../services/api';
import toast from 'react-hot-toast';
import './TransactionsPage.css';

const CATEGORIES = [
  'Food & Dining', 'Groceries', 'Shopping', 'Transport', 'Entertainment',
  'Healthcare', 'Education', 'Utilities', 'Rent & Housing', 'Travel',
  'Personal Care', 'Investments', 'Salary', 'Freelance', 'Business',
  'Gifts', 'Subscriptions', 'Insurance', 'EMI & Loans', 'Other'
];

const PAYMENT_METHODS = ['Cash', 'UPI', 'Credit Card', 'Debit Card', 'Net Banking', 'Cheque', 'Other'];

const EMPTY_FORM = {
  type: 'expense', amount: '', description: '', category: '',
  date: new Date().toISOString().slice(0, 10),
  paymentMethod: 'UPI', notes: ''
};

const getCategoryIcon = (cat) => {
  const icons = { 'Food & Dining':'🍽️','Groceries':'🛒','Shopping':'🛍️','Transport':'🚗','Entertainment':'🎬','Healthcare':'🏥','Education':'📚','Utilities':'💡','Rent & Housing':'🏠','Travel':'✈️','Personal Care':'💅','Investments':'📈','Salary':'💼','Freelance':'💻','Business':'🏢','Gifts':'🎁','Subscriptions':'📺','Insurance':'🛡️','EMI & Loans':'🏦','Other':'💰' };
  return icons[cat] || '💰';
};

export default function TransactionsPage() {
  const [transactions, setTransactions] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editTx, setEditTx] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [filters, setFilters] = useState({ type: '', category: '', search: '', page: 1 });
  const [selected, setSelected] = useState(new Set());

  const loadTransactions = useCallback(async () => {
    setLoading(true);
    try {
      const params = { limit: 20, ...filters };
      Object.keys(params).forEach(k => { if (!params[k]) delete params[k]; });
      const res = await transactionAPI.getAll(params);
      setTransactions(res.data.transactions);
      setPagination(res.data.pagination);
    } catch {
      toast.error('Failed to load transactions');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => { loadTransactions(); }, [loadTransactions]);

  const openAdd = () => {
    setEditTx(null);
    setForm(EMPTY_FORM);
    setShowModal(true);
  };

  const openEdit = (tx) => {
    setEditTx(tx);
    setForm({
      type: tx.type, amount: tx.amount, description: tx.description,
      category: tx.category, date: new Date(tx.date).toISOString().slice(0,10),
      paymentMethod: tx.paymentMethod, notes: tx.notes || ''
    });
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editTx) {
        await transactionAPI.update(editTx._id, form);
        toast.success('Transaction updated');
      } else {
        await transactionAPI.create(form);
        toast.success('Transaction added');
      }
      setShowModal(false);
      loadTransactions();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this transaction?')) return;
    try {
      await transactionAPI.delete(id);
      toast.success('Deleted');
      loadTransactions();
    } catch {
      toast.error('Failed to delete');
    }
  };

  const handleBulkDelete = async () => {
    if (!window.confirm(`Delete ${selected.size} transactions?`)) return;
    try {
      await transactionAPI.bulkDelete([...selected]);
      setSelected(new Set());
      toast.success(`Deleted ${selected.size} transactions`);
      loadTransactions();
    } catch {
      toast.error('Bulk delete failed');
    }
  };

  const toggleSelect = (id) => {
    const s = new Set(selected);
    s.has(id) ? s.delete(id) : s.add(id);
    setSelected(s);
  };

  const toggleAll = () => {
    if (selected.size === transactions.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(transactions.map(t => t._id)));
    }
  };

  return (
    <div className="tx-page fade-in">
      <div className="page-header">
        <div>
          <h1>Transactions</h1>
          <p>{pagination.total} total transactions</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {selected.size > 0 && (
            <button className="btn btn-danger" onClick={handleBulkDelete}>
              🗑 Delete ({selected.size})
            </button>
          )}
          <button className="btn btn-primary" onClick={openAdd}>
            + Add Transaction
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="card filters-bar">
        <input
          className="input"
          placeholder="🔍 Search transactions..."
          value={filters.search}
          onChange={e => setFilters(f => ({ ...f, search: e.target.value, page: 1 }))}
          style={{ flex: 2 }}
        />
        <select className="input" value={filters.type} onChange={e => setFilters(f => ({ ...f, type: e.target.value, page: 1 }))}>
          <option value="">All Types</option>
          <option value="income">Income</option>
          <option value="expense">Expense</option>
        </select>
        <select className="input" value={filters.category} onChange={e => setFilters(f => ({ ...f, category: e.target.value, page: 1 }))}>
          <option value="">All Categories</option>
          {CATEGORIES.map(c => <option key={c}>{c}</option>)}
        </select>
        {(filters.search || filters.type || filters.category) && (
          <button className="btn btn-ghost btn-sm" onClick={() => setFilters({ type:'', category:'', search:'', page:1 })}>
            Clear
          </button>
        )}
      </div>

      {/* Table */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        {loading ? (
          <div className="loading-center"><div className="spinner" /></div>
        ) : transactions.length === 0 ? (
          <div className="empty-state">
            <div className="icon">↕</div>
            <p>No transactions found</p>
          </div>
        ) : (
          <>
            <div className="tx-table-wrapper">
              <table className="tx-table">
                <thead>
                  <tr>
                    <th style={{ width: 40 }}>
                      <input type="checkbox"
                        checked={selected.size === transactions.length && transactions.length > 0}
                        onChange={toggleAll}
                      />
                    </th>
                    <th>Description</th>
                    <th>Category</th>
                    <th>Date</th>
                    <th>Payment</th>
                    <th>Amount</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.map(tx => (
                    <tr key={tx._id} className={selected.has(tx._id) ? 'selected' : ''}>
                      <td>
                        <input type="checkbox"
                          checked={selected.has(tx._id)}
                          onChange={() => toggleSelect(tx._id)}
                        />
                      </td>
                      <td>
                        <div className="tx-desc-cell">
                          <span className="tx-type-dot" data-type={tx.type} />
                          <div>
                            <div className="tx-desc-text">{tx.description}</div>
                            {tx.notes && <div className="tx-notes">{tx.notes}</div>}
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className="category-chip">
                          {getCategoryIcon(tx.category)} {tx.category}
                          {tx.aiCategorized && <span className="badge badge-ai" style={{marginLeft:4}}>AI</span>}
                        </span>
                      </td>
                      <td className="tx-date-cell">{new Date(tx.date).toLocaleDateString('en-IN')}</td>
                      <td>
                        <span className="method-badge">{tx.paymentMethod}</span>
                      </td>
                      <td>
                        <span className={tx.type === 'income' ? 'amount-income' : 'amount-expense'} style={{ fontWeight: 600 }}>
                          {tx.type === 'income' ? '+' : '-'}₹{tx.amount.toLocaleString('en-IN')}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button className="btn btn-ghost btn-sm btn-icon" onClick={() => openEdit(tx)} title="Edit">✏️</button>
                          <button className="btn btn-danger btn-sm btn-icon" onClick={() => handleDelete(tx._id)} title="Delete">🗑</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {pagination.pages > 1 && (
              <div className="pagination">
                <button className="btn btn-ghost btn-sm" disabled={filters.page <= 1}
                  onClick={() => setFilters(f => ({ ...f, page: f.page - 1 }))}>
                  ← Prev
                </button>
                <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>
                  Page {filters.page} of {pagination.pages}
                </span>
                <button className="btn btn-ghost btn-sm" disabled={filters.page >= pagination.pages}
                  onClick={() => setFilters(f => ({ ...f, page: f.page + 1 }))}>
                  Next →
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Add/Edit Modal */}
      {showModal && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setShowModal(false)}>
          <div className="modal fade-in">
            <div className="modal-header">
              <h2>{editTx ? 'Edit Transaction' : 'Add Transaction'}</h2>
              <button className="btn btn-ghost btn-icon" onClick={() => setShowModal(false)}>✕</button>
            </div>

            <form onSubmit={handleSubmit} className="tx-form">
              {/* Type toggle */}
              <div className="type-toggle">
                <button type="button"
                  className={`type-btn ${form.type === 'expense' ? 'active expense' : ''}`}
                  onClick={() => setForm(f => ({ ...f, type: 'expense' }))}>
                  − Expense
                </button>
                <button type="button"
                  className={`type-btn ${form.type === 'income' ? 'active income' : ''}`}
                  onClick={() => setForm(f => ({ ...f, type: 'income' }))}>
                  + Income
                </button>
              </div>

              <div className="grid-2">
                <div className="input-group">
                  <label>Amount (₹) *</label>
                  <input className="input" type="number" step="0.01" min="0.01" placeholder="0.00"
                    value={form.amount} onChange={e => setForm(f => ({ ...f, amount: e.target.value }))} required />
                </div>
                <div className="input-group">
                  <label>Date *</label>
                  <input className="input" type="date" value={form.date}
                    onChange={e => setForm(f => ({ ...f, date: e.target.value }))} required />
                </div>
              </div>

              <div className="input-group">
                <label>Description *</label>
                <input className="input" type="text" placeholder="What was this for?"
                  value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} required />
              </div>

              <div className="grid-2">
                <div className="input-group">
                  <label>Category (leave blank for AI)</label>
                  <select className="input" value={form.category}
                    onChange={e => setForm(f => ({ ...f, category: e.target.value }))}>
                    <option value="">🤖 Auto-categorize</option>
                    {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div className="input-group">
                  <label>Payment Method</label>
                  <select className="input" value={form.paymentMethod}
                    onChange={e => setForm(f => ({ ...f, paymentMethod: e.target.value }))}>
                    {PAYMENT_METHODS.map(m => <option key={m}>{m}</option>)}
                  </select>
                </div>
              </div>

              <div className="input-group">
                <label>Notes (optional)</label>
                <input className="input" type="text" placeholder="Any additional notes"
                  value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
              </div>

              {!form.category && (
                <div className="ai-notice">
                  🤖 AI will automatically categorize this transaction using Claude
                </div>
              )}

              <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 8 }}>
                <button type="button" className="btn btn-ghost" onClick={() => setShowModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? <><span className="spinner" style={{width:16,height:16}} /> Saving...</> : (editTx ? 'Update' : 'Add Transaction')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

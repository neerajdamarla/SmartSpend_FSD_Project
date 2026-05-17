import React, { useState, useRef } from 'react';
import { uploadAPI } from '../services/api';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import './UploadPage.css';

const BANKS = [
  'SBI', 'HDFC Bank', 'ICICI Bank', 'Axis Bank', 'Kotak Bank',
  'Yes Bank', 'PNB', 'Bank of Baroda', 'Canara Bank', 'Union Bank',
  'IDFC First Bank', 'IndusInd Bank', 'Federal Bank', 'Other'
];

export default function UploadPage() {
  const [file, setFile] = useState(null);
  const [bankName, setBankName] = useState('');
  const [step, setStep] = useState('upload'); // upload | preview | done
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const fileRef = useRef();
  const navigate = useNavigate();

  const handleFileDrop = (e) => {
    e.preventDefault();
    const f = e.dataTransfer?.files?.[0] || e.target.files?.[0];
    if (f) setFile(f);
  };

  const handlePreview = async () => {
    if (!file) { toast.error('Please select a file'); return; }
    if (!bankName) { toast.error('Please select your bank'); return; }

    setLoading(true);
    try {
      const res = await uploadAPI.preview(file, bankName);
      setPreview(res.data);
      setStep('preview');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to preview file');
    } finally {
      setLoading(false);
    }
  };

  const handleImport = async () => {
    setLoading(true);
    try {
      const res = await uploadAPI.uploadStatement(file, bankName);
      setResult(res.data);
      setStep('done');
      toast.success(`Imported ${res.data.count} transactions!`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Import failed');
    } finally {
      setLoading(false);
    }
  };

  const reset = () => {
    setFile(null);
    setBankName('');
    setPreview(null);
    setResult(null);
    setStep('upload');
    if (fileRef.current) fileRef.current.value = '';
  };

  const getFileIcon = (f) => {
    if (!f) return '📄';
    const ext = f.name.split('.').pop().toLowerCase();
    return { pdf: '📕', xlsx: '📗', xls: '📗', csv: '📄' }[ext] || '📄';
  };

  return (
    <div className="upload-page fade-in">
      <div className="page-header">
        <div>
          <h1>Import Bank Statement</h1>
          <p>Upload PDF, Excel, or CSV bank statements — Claude AI will extract and categorize all transactions</p>
        </div>
      </div>

      {step === 'upload' && (
        <div className="upload-container">
          <div className="upload-steps">
            <div className="step active"><span>1</span> Upload File</div>
            <div className="step-line" />
            <div className="step"><span>2</span> Preview</div>
            <div className="step-line" />
            <div className="step"><span>3</span> Import</div>
          </div>

          <div className="card upload-card">
            {/* Drop zone */}
            <div
              className={`drop-zone ${file ? 'has-file' : ''}`}
              onDragOver={e => e.preventDefault()}
              onDrop={handleFileDrop}
              onClick={() => fileRef.current?.click()}
            >
              <input
                ref={fileRef}
                type="file"
                accept=".pdf,.xlsx,.xls,.csv"
                style={{ display: 'none' }}
                onChange={handleFileDrop}
              />
              {file ? (
                <div className="file-selected">
                  <span className="file-icon">{getFileIcon(file)}</span>
                  <div>
                    <div className="file-name">{file.name}</div>
                    <div className="file-size">{(file.size / 1024).toFixed(1)} KB</div>
                  </div>
                  <button className="btn btn-ghost btn-sm" onClick={e => { e.stopPropagation(); reset(); }}>
                    ✕ Remove
                  </button>
                </div>
              ) : (
                <div className="drop-placeholder">
                  <div className="drop-icon">⬆</div>
                  <div className="drop-title">Drop your bank statement here</div>
                  <div className="drop-subtitle">or click to browse</div>
                  <div className="supported-formats">
                    Supports: PDF, Excel (.xlsx, .xls), CSV
                  </div>
                </div>
              )}
            </div>

            {/* Bank selection */}
            <div className="input-group">
              <label>Select Your Bank *</label>
              <select className="input" value={bankName} onChange={e => setBankName(e.target.value)}>
                <option value="">Choose bank...</option>
                {BANKS.map(b => <option key={b}>{b}</option>)}
              </select>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                Helps Claude AI understand the statement format better
              </div>
            </div>

            {/* How it works */}
            <div className="how-it-works">
              <h4>How it works</h4>
              <div className="steps-list">
                <div className="step-item">
                  <span className="step-num">1</span>
                  <div><strong>Extract</strong> — Claude reads your statement and finds all transactions</div>
                </div>
                <div className="step-item">
                  <span className="step-num">2</span>
                  <div><strong>Categorize</strong> — Each transaction is automatically assigned a category</div>
                </div>
                <div className="step-item">
                  <span className="step-num">3</span>
                  <div><strong>Import</strong> — All transactions are added to your account</div>
                </div>
              </div>
            </div>

            <button
              className="btn btn-primary"
              onClick={handlePreview}
              disabled={loading || !file || !bankName}
              style={{ width: '100%', justifyContent: 'center', padding: '13px' }}
            >
              {loading ? (
                <><span className="spinner" style={{width:18,height:18}} /> Analyzing with AI...</>
              ) : (
                '🤖 Analyze Statement'
              )}
            </button>
          </div>
        </div>
      )}

      {step === 'preview' && preview && (
        <div className="upload-container">
          <div className="upload-steps">
            <div className="step done"><span>✓</span> Upload File</div>
            <div className="step-line active" />
            <div className="step active"><span>2</span> Preview</div>
            <div className="step-line" />
            <div className="step"><span>3</span> Import</div>
          </div>

          <div className="card">
            <div className="preview-header">
              <div>
                <h3>Preview — {preview.totalFound} transactions found</h3>
                <p style={{ color: 'var(--text-muted)', fontSize: 13, marginTop: 4 }}>
                  Showing first 10. All {preview.totalFound} will be imported with AI categorization.
                </p>
              </div>
            </div>

            <div className="preview-table-wrapper">
              <table className="preview-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Description</th>
                    <th>Type</th>
                    <th>Amount</th>
                    <th>Payment</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.preview.map((tx, i) => (
                    <tr key={i}>
                      <td>{tx.date}</td>
                      <td style={{ maxWidth: 300, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {tx.description}
                      </td>
                      <td>
                        <span className={`badge ${tx.type === 'income' ? 'badge-income' : 'badge-expense'}`}>
                          {tx.type}
                        </span>
                      </td>
                      <td className={tx.type === 'income' ? 'amount-income' : 'amount-expense'} style={{ fontWeight: 600 }}>
                        ₹{tx.amount?.toLocaleString('en-IN')}
                      </td>
                      <td style={{ color: 'var(--text-muted)', fontSize: 12 }}>{tx.paymentMethod}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="preview-actions">
              <button className="btn btn-ghost" onClick={reset}>← Start over</button>
              <button
                className="btn btn-primary"
                onClick={handleImport}
                disabled={loading}
              >
                {loading ? (
                  <><span className="spinner" style={{width:18,height:18}} /> Importing...</>
                ) : (
                  `⬆ Import all ${preview.totalFound} transactions`
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {step === 'done' && result && (
        <div className="upload-container">
          <div className="success-card card">
            <div className="success-icon">✅</div>
            <h2>Import Successful!</h2>
            <p style={{ color: 'var(--text-muted)' }}>
              {result.count} transactions have been imported and categorized by AI
            </p>
            <div className="success-stats">
              <div className="stat">
                <div className="stat-value">{result.count}</div>
                <div className="stat-label">Transactions</div>
              </div>
              <div className="stat">
                <div className="stat-value">AI</div>
                <div className="stat-label">Auto-categorized</div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
              <button className="btn btn-ghost" onClick={reset}>Import More</button>
              <button className="btn btn-primary" onClick={() => navigate('/transactions')}>
                View Transactions →
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
